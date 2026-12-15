# GLOWIE – Shop mỹ phẩm

| Thư mục     | Nội dung |
|-------------|----------|
| `backend/`  | API Node.js + TypeScript + Express, PostgreSQL. Xem [backend/README.md](backend/README.md) |
| `frontend/` | React + TypeScript + Vite. Xem [frontend/README.md](frontend/README.md) |
| `docs/`     | Giải thích thiết kế database: [docs/database.md](docs/database.md) |
| `index.html`, `css/`, `js/` | Bản web tĩnh gốc (để đối chiếu giao diện) |

## Chạy toàn bộ ở máy

```bash
# 1. PostgreSQL (ví dụ bằng Docker)
docker run -d --name glowie-pg -e POSTGRES_PASSWORD=devpass -e POSTGRES_DB=glowie -p 5432:5432 postgres:16

# 2. Backend
cd backend
cp .env.example .env      # sửa DATABASE_URL cho đúng mật khẩu
npm install
npm run migrate           # tạo bảng
npm run seed              # nạp dữ liệu mẫu (chạy lại nhiều lần không bị trùng)
npm run dev               # http://localhost:3000

# 3. Frontend (terminal khác)
cd frontend
npm install
npm run dev               # http://localhost:5173
```
