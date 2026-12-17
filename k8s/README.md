# Triển khai GLOWIE lên Kubernetes

Chạy các lệnh dưới đây trên `k8s-master` (đã có `kubectl`), trong thư mục repo:

```bash
git clone https://github.com/quangdm006/comestic-shop.git
cd comestic-shop
```

| File | Tạo ra |
|---|---|
| `00-namespace.yaml` | Namespace `glowie` |
| `10-postgres.yaml` | PostgreSQL: StatefulSet (1 pod, ổ 5 GiB) + Service `postgres` |
| `20-backend-config.yaml` | ConfigMap: biến môi trường không bí mật của backend |
| `30-backend.yaml` | Backend: Deployment (2 pod) + Service `backend` |
| `40-frontend.yaml` | Frontend: Deployment (2 pod) + Service NodePort `30080` |
| `jobs/migrate.yaml` | Job tạo/cập nhật bảng |
| `jobs/seed.yaml` | Job nạp dữ liệu mẫu |
| `cd/rbac.yaml` | Quyền tối thiểu cho CD (ServiceAccount `cd-deployer`), xem mục CD |
| `monitoring/` | Prometheus + Grafana (namespace `monitoring`), xem mục Giám sát |

Secret `glowie-db` (mật khẩu DB) **không nằm trong Git**: tạo bằng lệnh ở bước 2.

## 0. Chuẩn bị cụm (một lần)

Cụm kubeadm chưa có chỗ cấp ổ đĩa cho PersistentVolumeClaim. Cài
local-path-provisioner: ổ đĩa là một thư mục trên node chạy pod postgres.

```bash
LPP_VERSION=$(curl -fsSL https://api.github.com/repos/rancher/local-path-provisioner/releases/latest \
  | grep -m1 '"tag_name"' | cut -d'"' -f4)
kubectl apply -f "https://raw.githubusercontent.com/rancher/local-path-provisioner/${LPP_VERSION}/deploy/local-path-storage.yaml"
# Đặt làm StorageClass mặc định, để PVC không ghi storageClassName vẫn dùng được
kubectl patch storageclass local-path \
  -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"true"}}}'
kubectl get storageclass     # local-path (default)
```

Lưu ý vận hành: dữ liệu postgres nằm trên **một** worker
(`/opt/local-path-provisioner/`). Worker đó hỏng thì pod postgres không chuyển
sang worker khác được.

## 1. Namespace

```bash
kubectl apply -f k8s/00-namespace.yaml
```

## 2. Secret (một lần)

```bash
# Mật khẩu ngẫu nhiên, chỉ gồm 0-9a-f nên đặt vào URL không bị lỗi
PGPASS=$(openssl rand -hex 16)
kubectl -n glowie create secret generic glowie-db \
  --from-literal=POSTGRES_PASSWORD="$PGPASS" \
  --from-literal=DATABASE_URL="postgres://glowie:${PGPASS}@postgres:5432/glowie" \
  --from-literal=ADMIN_TOKEN="$(openssl rand -hex 24)"
unset PGPASS
```

Postgres chỉ đọc `POSTGRES_PASSWORD` ở **lần khởi tạo đầu tiên** (ổ còn trống).
Tạo lại Secret với mật khẩu khác sau đó thì backend sẽ báo sai mật khẩu.

`ADMIN_TOKEN` là mã vào trang quản trị `/admin`. Secret tạo trước khi có trang admin
thì **thêm** key này (không tạo lại Secret, để giữ mật khẩu DB):

```bash
kubectl -n glowie patch secret glowie-db --type merge \
  -p "{\"stringData\":{\"ADMIN_TOKEN\":\"$(openssl rand -hex 24)\"}}"
kubectl -n glowie rollout restart deployment backend   # pod chỉ đọc env lúc khởi động
```

Không có key `ADMIN_TOKEN` thì backend vẫn chạy, chỉ có API quản trị bị tắt (404).

## 3. Postgres, rồi migrate và seed

```bash
kubectl apply -f k8s/10-postgres.yaml
kubectl -n glowie rollout status statefulset/postgres --timeout=180s

kubectl apply -f k8s/jobs/migrate.yaml
kubectl -n glowie wait --for=condition=complete job/migrate --timeout=180s
kubectl apply -f k8s/jobs/seed.yaml
kubectl -n glowie wait --for=condition=complete job/seed --timeout=180s
```

## 4. Backend và frontend

```bash
kubectl apply -f k8s/20-backend-config.yaml -f k8s/30-backend.yaml -f k8s/40-frontend.yaml
kubectl -n glowie rollout status deployment/backend --timeout=180s
kubectl -n glowie rollout status deployment/frontend --timeout=180s
kubectl -n glowie get pods -o wide
```

## 5. Mở trang web

NodePort `30080` mở trên mọi node. Cho phép IP nhà bạn vào cổng đó (Cloud Shell):

```bash
gcloud compute firewall-rules create k8s-allow-nodeport-home \
  --network=k8s-vpc --allow=tcp:30080 --source-ranges=<IP_NHÀ_BẠN>/32
```

Rồi mở `http://<IP public của một worker bất kỳ>:30080`.

## 6. Trang quản trị

Mở `http://<IP worker>:30080/admin` và nhập mã quản trị. Lấy mã (trên master):

```bash
kubectl -n glowie get secret glowie-db -o jsonpath='{.data.ADMIN_TOKEN}' | base64 -d; echo
```

Đổi mã: chạy lại lệnh `patch` ở bước 2 rồi `rollout restart`. Ai đang mở trang admin
sẽ tự bị đưa về màn hình đăng nhập.

Lưu ý: NodePort đang là HTTP, mã quản trị đi qua mạng **không mã hoá**. Chỉ mở firewall
cổng 30080 cho IP của bạn; cần HTTPS (Ingress + cert-manager) trước khi mở cho mọi người.

## CD: tự deploy khi merge vào main

```
merge vào main ─► CI (test, build, đẩy image :<SHA>) ─► CD (.github/workflows/cd.yml)
                                                         migrate ─► rolling update ─► smoke test
                                                         hỏng thì tự rollout undo
```

CD chạy trên một **self-hosted runner đặt trên k8s-master**. Runner tự gọi ra GitHub
(chỉ HTTPS đi ra), nên **không mở thêm cổng nào** vào cụm. Runner chạy bằng user
`gh-runner` (không sudo), kubectl của nó dùng ServiceAccount `cd-deployer`
(`k8s/cd/rbac.yaml`): chỉ deploy được trong namespace `glowie`, không đọc được Secret,
không xoá được postgres/PVC/namespace.

Tag image trong các file YAML trên Git **không cần sửa tay nữa**: CD tự thay bằng SHA của
commit vừa qua CI, chỉ trong bản sao trên runner.

### Cài đặt (một lần)

**1. RBAC và kubeconfig cho runner** (trên master, quyền admin cụm):

```bash
kubectl apply -f k8s/cd/rbac.yaml
sudo useradd --create-home --shell /bin/bash gh-runner
CA=$(kubectl config view --raw --minify -o jsonpath='{.clusters[0].cluster.certificate-authority-data}')
SERVER=$(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}')
TOKEN=$(kubectl -n glowie get secret cd-deployer-token -o jsonpath='{.data.token}' | base64 -d)
sudo -u gh-runner mkdir -p /home/gh-runner/.kube
sudo -u gh-runner tee /home/gh-runner/.kube/config >/dev/null <<EOF
apiVersion: v1
kind: Config
clusters: [{name: glowie, cluster: {server: $SERVER, certificate-authority-data: $CA}}]
users: [{name: cd-deployer, user: {token: $TOKEN}}]
contexts: [{name: cd, context: {cluster: glowie, user: cd-deployer, namespace: glowie}}]
current-context: cd
EOF
sudo chmod 600 /home/gh-runner/.kube/config; unset TOKEN
sudo -u gh-runner kubectl auth can-i get secrets -n glowie     # phải ra: no
```

**2. Lấy mã đăng ký runner**: GitHub repo → Settings → Actions → Runners →
**New self-hosted runner** → Linux x64. Copy chuỗi sau `--token` (hết hạn sau 1 giờ).

**3. Cài runner** (trên master):

```bash
sudo -iu gh-runner
mkdir -p actions-runner && cd actions-runner
V=$(curl -fsSL https://api.github.com/repos/actions/runner/releases/latest | grep -m1 '"tag_name"' | cut -d'"' -f4 | sed 's/^v//')
curl -fsSL -o runner.tar.gz "https://github.com/actions/runner/releases/download/v${V}/actions-runner-linux-x64-${V}.tar.gz"
tar xzf runner.tar.gz && rm runner.tar.gz
./config.sh --unattended --url https://github.com/quangdm006/comestic-shop \
  --name k8s-master --labels glowie-deploy --token <MÃ_ĐĂNG_KÝ>
exit
cd /home/gh-runner/actions-runner
sudo ./bin/installdependencies.sh        # thư viện runner cần (libicu...)
sudo ./svc.sh install gh-runner          # chạy như service systemd, tự bật lại khi reboot
sudo ./svc.sh start
sudo ./svc.sh status
```

Trên GitHub (Settings → Actions → Runners) runner `k8s-master` phải hiện **Idle**.

**4. Bảo vệ runner (repo đang public, bắt buộc)**: Settings → Actions → General →
"Fork pull request workflows from outside collaborators" → chọn
**Require approval for all external contributors**. Không làm bước này thì người lạ có thể
mở pull request sửa workflow để chạy code trên chính máy master.

### Dùng hằng ngày

- Merge PR vào main là xong. Theo dõi ở tab **Actions** → CI rồi CD.
- Deploy lại bản main hiện tại: Actions → CD → **Run workflow**.
- CD hỏng ở bước migrate: bản cũ vẫn chạy nguyên (chưa rollout gì). Xem log trong job CD.
- CD hỏng ở bước deploy/smoke test: tự `rollout undo` về bản trước.
- Gỡ runner: `cd /home/gh-runner/actions-runner && sudo ./svc.sh stop && sudo ./svc.sh uninstall`,
  rồi xoá runner trên GitHub.

## Giám sát: Prometheus + Grafana

```
Prometheus ──(mỗi 15s đọc /metrics)──> 2 pod backend (namespace glowie)
    ▲
Grafana (NodePort 30300) ──(truy vấn PromQL)──┘
```

- **Prometheus** tự tìm các pod backend qua API của Kubernetes (chỉ có quyền *đọc danh sách pod*
  trong namespace `glowie`), giữ dữ liệu 7 ngày (tối đa 4GB) trên PVC 5Gi. Không mở ra ngoài cụm.
- **Grafana** có sẵn nguồn dữ liệu Prometheus và dashboard **GLOWIE – Backend**:
  số pod đang chạy, request/giây, tỉ lệ lỗi 5xx, độ trễ p95 theo route, pool kết nối DB,
  RAM/CPU mỗi pod, event loop lag.
- Nằm ở namespace riêng `monitoring`. CD **không** đụng tới phần này: sửa xong thì apply tay.

### Cài đặt (một lần)

```bash
kubectl apply -f k8s/monitoring/00-namespace.yaml
# Mật khẩu admin Grafana: sinh ngẫu nhiên, chỉ nằm trong Secret, không vào Git.
kubectl -n monitoring create secret generic grafana-admin \
  --from-literal=admin-user=admin --from-literal=admin-password="$(openssl rand -base64 18)"
kubectl apply -f k8s/monitoring/
kubectl -n monitoring get pods          # prometheus và grafana: Running
```

Mở firewall GCP cho cổng **30300** (giống cổng 30080 của web), chỉ cho IP của bạn, rồi vào
`http://<IP worker>:30300`, đăng nhập `admin` với mật khẩu lấy bằng:

```bash
kubectl -n monitoring get secret grafana-admin -o jsonpath='{.data.admin-password}' | base64 -d; echo
```

### Xem Prometheus

Prometheus không mở ra ngoài. Mở tạm qua port-forward trên master, rồi dùng tunnel SSH từ máy bạn:

```bash
kubectl -n monitoring port-forward svc/prometheus 9090:9090
# Máy bạn: ssh -L 9090:127.0.0.1:9090 quang@<IP master>  -> mở http://localhost:9090
```

Status → Targets phải thấy 2 dòng `glowie-backend` trạng thái **UP**.

### Vận hành

- **Sửa `prometheus.yml`**: apply lại rồi `kubectl -n monitoring rollout restart deploy/prometheus`
  (Prometheus không tự đọc lại config). Pod khởi động lại mất vài giây dữ liệu, không mất dữ liệu cũ.
- **Sửa dashboard trên giao diện**: chỉ giữ tới khi pod Grafana khởi động lại. Muốn giữ lâu dài:
  Export JSON rồi chép vào ConfigMap `grafana-dashboards` trong `30-grafana.yaml`.
- **Disk**: PVC dùng local-path, tức là thư mục trên node đang chạy pod. Node đó hỏng thì mất lịch sử
  metrics (chấp nhận được với dữ liệu giám sát, khác với DB).
- **Đổi mật khẩu Grafana**: đổi trong Secret không có tác dụng sau lần chạy đầu (Grafana đã lưu
  vào DB của nó). Đổi trên giao diện, hoặc `kubectl -n monitoring exec deploy/grafana -- grafana cli admin reset-admin-password <mới>`.

## Cập nhật phiên bản thủ công (khi không dùng CD)

CI đẩy image có tag là commit SHA trên main. Đổi tag ở **4 chỗ** (backend, frontend, 2 job).
Chỉ deploy tag mà CI đã đẩy xong (xem tab Actions trên GitHub), không thì pod bị `ImagePullBackOff`.

```bash
NEW=<commit SHA mới trên main>
sed -i -E "s#(quangdm006/glowie-(backend|frontend)):[^[:space:]]+#\1:${NEW}#" \
  k8s/30-backend.yaml k8s/40-frontend.yaml k8s/jobs/*.yaml

kubectl -n glowie delete job migrate seed --ignore-not-found
kubectl apply -f k8s/jobs/migrate.yaml
kubectl -n glowie wait --for=condition=complete job/migrate --timeout=180s
kubectl apply -f k8s/30-backend.yaml -f k8s/40-frontend.yaml
kubectl -n glowie rollout status deployment/backend
```

Lỗi thì quay về bản trước: `kubectl -n glowie rollout undo deployment/backend`.

## Gỡ lỗi nhanh

```bash
kubectl -n glowie get pods                       # trạng thái
kubectl -n glowie describe pod <tên-pod>         # Events cuối: vì sao Pending/CrashLoop
kubectl -n glowie logs <tên-pod>                 # log JSON của app
kubectl -n glowie logs job/migrate               # log migrate
kubectl -n glowie exec -it postgres-0 -- psql -U glowie glowie   # vào SQL
```
