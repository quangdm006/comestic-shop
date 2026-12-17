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

## Cập nhật phiên bản mới

CI đẩy image có tag là commit SHA. Đổi tag ở **4 chỗ** (backend, frontend, 2 job).
(Tag hiện tại `admin-9859b56` là bản build tay từ nhánh `feat/admin` trước khi merge;
sau khi merge vào main thì đổi sang SHA mà CI đẩy lên.)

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
