# VocabFlow AI Application Security Review

> **Cập nhật:** 2026-12-11
> **Phạm vi:** rà soát tĩnh source và các file đang được Git theo dõi trong monorepo. Không kết nối production, không kiểm tra Git remote/history, không chạy kiểm thử khai thác hoặc pentest.
> **Đánh giá hiện tại:** HIGH cho đến khi hoàn tất các việc cần truy cập Cloudflare và database production.

## Tóm tắt

| Mã | Mức | Phát hiện | Trạng thái |
|---|---|---|---|
| SEC-001 | Critical trước sửa | OAuth cấp token dựa trên email do client gửi ở Admin API và Kid API | Đã sửa source: tất cả API xác minh Firebase ID token, email đã xác minh, provider và thiết bị |
| SEC-002 | High trước sửa | Hai Cloudflare tunnel credential JSON được Git theo dõi | Đã bỏ credential JSON khỏi Git index; cần thu hồi/đổi credential và xử lý Git history bên ngoài repo |
| SEC-003 | High trước sửa | CORS chấp nhận origin bằng kiểm tra hậu tố domain khi bật credentials | Đã chuyển sang allowlist origin chính xác trong bốn API |
| SEC-004 | High trước sửa | SQL/scripts hướng dẫn tài khoản demo với mật khẩu cố định và quyền admin/Pro | Đã vô hiệu SQL fixture cũ; scripts cần biến môi trường và chặn production; tài liệu không còn công bố mật khẩu |
| SEC-005 | Medium trước sửa | Access token dài hạn; auth endpoints thiếu rate limiting | Đã giới hạn access token tối đa 60 phút (mặc định 15 phút), thêm fixed-window rate limit bằng Redis cho các API |
| SEC-006 | Critical trước sửa | Prisma seed xóa user và lịch sử học; Compose có mật khẩu mặc định | Đã bỏ thao tác xóa dữ liệu toàn cục; demo accounts opt-in local; Compose yêu cầu DB, RabbitMQ và JWT secrets |

## Các sửa đổi đã thực hiện

### SEC-001 — Xác minh OAuth

Các OAuth service tại `apps/api`, `services/app-api`, `services/admin-api`, và `services/kid-api` chỉ lấy danh tính từ Firebase ID token đã xác minh chữ ký, issuer, audience, hạn dùng, provider và email đã xác minh. Token thiếu hoặc không hợp lệ bị từ chối; tài khoản đặc quyền không được đăng nhập qua luồng OAuth tự động. Endpoint yêu cầu device ID để tiếp tục kiểm soát thiết bị.

### SEC-002 — Credential tunnel

`infra/cloudflared/credentials.json` và credential JSON theo UUID được `config.yml` tham chiếu đã được bỏ khỏi Git index. File local bị `.gitignore` giữ lại để không làm hỏng cấu hình tunnel của máy phát triển. Credential tunnel, các giá trị `.env.example` trước đây và mật khẩu fixture từng nằm trong các commit trước; cần coi chúng là đã lộ dù file hiện tại đã được sửa. Hãy rotate/revoke tunnel ở Cloudflare; nếu các giá trị cũ từng được dùng, đổi DB/RabbitMQ/JWT/master/account secrets và thu hồi session production. Sau đó phối hợp nhóm để làm sạch Git history/remote; không rewrite history khi chưa thống nhất với người đang dùng branch.

### SEC-003 — CORS

Các API chỉ phản hồi CORS credentialed cho origin khớp chính xác danh sách cấu hình. Đã bỏ các kiểm tra `endsWith`/`startsWith` có thể chấp nhận hostname không tin cậy.

Docker Compose chỉ publish API ports trên loopback. Các API tin cậy proxy private Docker để rate limiter dùng địa chỉ client được proxy cung cấp; không lấy địa chỉ từ header tùy ý trong controller.

Auth endpoints dùng fixed-window counters atomically increment trong Redis, key chứa hash của IP/email thay vì PII rõ. Khi Redis không khả dụng, service hiện fallback sang counter bounded in-memory để không chặn đăng nhập; giới hạn khi đó chỉ còn theo từng process.

### SEC-004 — Tài khoản/fixture demo

Các bản `prisma/seed_accounts.sql` đã được thay bằng thông báo vô hiệu hóa script seed tài khoản cố định. `create-accounts` và `clean-and-seed-games` không còn chứa mật khẩu cố định: chúng yêu cầu password qua environment, cờ bật rõ ràng và chỉ chạy khi `NODE_ENV` là `development` hoặc `test`. README/build output không còn gợi ý credential dùng chung. Hash của user mock trong fake arena được tạo ngẫu nhiên lúc chạy.

Các tài khoản demo có thể đã được tạo trước đây trong database. Việc sửa source không đổi mật khẩu hoặc thu hồi session trong database đang chạy.

### SEC-006 — Seed an toàn và cấu hình Compose

`prisma:seed` không còn xóa user, study sessions, review events, thanh toán, thông báo hoặc dữ liệu hỗ trợ. Tài khoản/progress demo chỉ được tạo khi `ENABLE_DEMO_ACCOUNTS=true`, `NODE_ENV` là `development` hoặc `test`, và email/password được cấu hình rõ; nếu không thì phần seed user bị bỏ qua. Docker Compose không còn mật khẩu PostgreSQL/RabbitMQ mặc định; API service yêu cầu `DATABASE_URL`, JWT access/refresh secrets và RabbitMQ credentials. API ports chỉ bind trên loopback.

## Việc còn cần hoàn tất

1. **Cloudflare:** thu hồi tunnel credential cũ, phát hành credential mới cho máy cần chạy tunnel, kiểm tra audit log và remote Git. Nếu secret đã được push, xóa/rotate trước khi cân nhắc rewrite history.
2. **Production secrets/data:** xác minh liệu seed account scripts từng chạy hoặc `.env.example` values cũ từng được dùng; nếu có, đổi mật khẩu/tài khoản và DB/RabbitMQ/JWT/master secrets, thu hồi refresh/session token, kiểm tra subscription/quyền đặc quyền được cấp từ fixture.
3. **Runtime config:** điền các giá trị trống trong `.env.example` bằng secrets riêng trước khi chạy Docker; cung cấp UUID Cloudflare credential trong thư mục ignored nếu bật tunnel.
4. **Auth abuse controls:** Redis client hiện có fallback in-memory khi Redis mất kết nối; khi chạy nhiều replica, fallback này không còn là quota toàn cụm. Theo dõi lỗi Redis và giữ cấu hình Redis ổn định để giới hạn dùng chung có hiệu lực.
5. **Refresh/session:** access token mặc định 15 phút và tối đa 60 phút; cần kiểm thử luồng refresh ở web/mobile và xác nhận proxy production truyền client IP đúng trước khi deploy.
6. **Kiểm chứng:** chạy test hồi quy OAuth/CORS/rate limit và kiểm thử tích hợp với cấu hình production-like; thực hiện secret scan cả Git history và các remote đã phát hành.

## Dữ liệu người dùng trong source

Không tìm thấy database dump hoặc file SQLite/DB được Git theo dõi trong lần rà soát này. Các fixture còn lại có danh tính giả lập phục vụ phát triển/đấu trường; không có cơ sở để khẳng định mọi email tên miền nội bộ trong fixture đều là dữ liệu giả, nên cần chủ sở hữu xác nhận trước khi dùng các fixture đó ở production. Không thể kết luận database production có hay không có dữ liệu người dùng vì database không được kiểm tra.

## Giới hạn xác minh

Build của cả bốn NestJS API, cú pháp script JavaScript/build shell, và `git diff --check` đều thành công. Chưa chạy test suite hoặc pentest; chưa xác minh trạng thái Cloudflare credential, Git remote/history, CORS ở deployment, database production, logging của proxy hoặc các cấu hình bảo vệ từ hạ tầng.
