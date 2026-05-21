# Bối cảnh & Ngữ cảnh Dự án (Project Context)

Tài liệu này cung cấp toàn bộ ngữ cảnh về kiến trúc, cấu trúc thư mục, dữ liệu mẫu, các ca sử dụng (use cases), giao thức API và hướng dẫn vận hành của dự án. Bạn có thể sử dụng nội dung này để làm ngữ cảnh đầu vào (context) cho các công cụ AI bên ngoài hoặc lập trình viên mới tham gia dự án.

---

## 1. Tổng quan Đề tài

*   **Tên đề tài**: *Nghiên cứu và phát triển giải pháp xử lý và truy vấn dữ liệu dòng cho công ty viễn thông dùng Bloom Filter*.
*   **Mô tả bài toán**: Xử lý và truy vấn dữ liệu dòng theo thời gian thực tế thường tốn kém tài nguyên và độ trễ cao, gây hạn chế trong phân tích và trực quan hóa. Đề tài này hướng đến việc phát triển một giải pháp dùng kỹ thuật **Bloom Filter** và cấu trúc chỉ mục **RangeLH (Range Linear Hashing)** để tạo một lớp dữ liệu trung gian. Lớp này cho phép thực hiện nhanh các phép kiểm tra sự tồn tại (membership check) và các phép toán gom cụm khoảng (range aggregation) nhanh hơn nhiều so với việc truy vấn trực tiếp trên tập dữ liệu thô (raw data) hoặc cơ sở dữ liệu truyền thống. Giải pháp đáp ứng tốt yêu cầu dữ liệu dòng cập nhật liên tục theo thời gian thực.

---

## 2. Kiến trúc Hệ thống & Quy tắc Phân rã

Dự án được phân rã thành **3 thành phần cốt lõi độc lập** để đảm bảo tính module và linh hoạt khi triển khai thực tế (khác biệt giữa môi trường phát triển - dev time và vận hành - deploy time). **Tuyệt đối không ràng buộc trực tiếp 3 thành phần này vào nhau**:

```mermaid
graph TD
    App[BloomFilterApplication<br/>NodeJS / Express / React]
    Driver[BloomFilterDriver<br/>TypeScript SDK / HTTP Client]
    Process[BloomFilterProcess<br/>C++17 Daemon Service / HTTP API]

    App -->|Sử dụng thư viện SDK| Driver
    Driver -->|Gọi HTTP REST API| Process
```

1.  **`BloomFilterProcess`**: Nhân xử lý lõi (Core Engine) viết bằng C++17, chạy dưới dạng một dịch vụ nền (Daemon Service) cung cấp các API xử lý Bloom Filter và RangeLH qua giao thức HTTP REST.
2.  **`BloomFilterDriver`**: Thư viện SDK (Client Library) viết bằng TypeScript, đóng gói các cuộc gọi API REST tới `BloomFilterProcess`. Hỗ trợ kiểm soát vòng đời request (timeout, hủy request qua `AbortSignal`), validate dữ liệu đầu vào và cung cấp kiểu dữ liệu an toàn (type safety) cho các ứng dụng.
3.  **`BloomFilterApplication`**: Ứng dụng web hoàn chỉnh (Frontend React + Backend Express.js), sử dụng `BloomFilterDriver` để tương tác với dịch vụ xử lý Bloom Filter nền.

---

## 3. Cấu trúc Thư mục Dự án

```
DoAnTotNghiep/
├── BloomFilterProcess/       # Chương trình lõi chạy Bloom Filter (C++17, HTTP Server, CMake)
├── BloomFilterDriver/        # Thư viện SDK TypeScript kết nối tới BloomFilterProcess
├── BloomFilterApplication/   # Ứng dụng Web minh họa (Backend ExpressJS + Frontend React)
├── BloomFilterLibraryTest/   # Thư mục chứa các kịch bản kiểm thử tích hợp hệ thống (System Testing)
├── TelcoData/                # Dữ liệu viễn thông thực tế và các kịch bản demo (Use Cases)
│   ├── Doanh_brcd_didong.csv # Tệp dữ liệu dòng viễn thông thô (~47.8MB)
│   ├── usecase1/             # Demo tối ưu truy vấn thành viên (PostgreSQL + Bloom Filter)
│   └── usecase2/             # Demo tối ưu gom cụm khoảng (PostgreSQL vs RangeLH)
├── Report/                   # Báo cáo đồ án tốt nghiệp viết bằng LaTeX
├── resources/                # Tài liệu tham khảo của dự án (gồm các file đồ án mẫu như Thesis_Win.pdf)
├── report-compile            # Script shell để biên dịch tài liệu LaTeX trong thư mục Report
└── docker-compose.yml        # Docker compose để chạy thử nghiệm toàn bộ hệ thống
```

---

## 4. Đặc tả Dữ liệu dòng Viễn thông (Telco Dataset)

Tập dữ liệu viễn thông được lưu trữ tại `TelcoData/Doanh_brcd_didong.csv` bao gồm các thuộc tính chính:

*   **Mã đơn vị (Unit ID)**: Số nguyên định danh đơn vị kinh doanh chịu trách nhiệm quản lý khách hàng (ví dụ: `100`, `200`, `400`).
*   **Mã thanh toán (Payment ID)**: Chuỗi ký tự định danh duy nhất cho giao dịch thanh toán của khách hàng (ví dụ: `TNH-17-0034344`).
*   **Tên khách hàng (Customer Name)**: Họ và tên tiếng Việt của khách hàng (ví dụ: `Lương Thị Bích`, `Trần Thị Mỹ`).
*   **Địa chỉ (Address)**: Chuỗi địa chỉ chi tiết của khách hàng (ví dụ: `Ấp Trường, Xã Hảo Đước, Huyện Châu Thành, Tây Ninh`).
*   **Phát sinh (Accrued Amount)**: Số tiền cước phát sinh trong chu kỳ thanh toán của dịch vụ (không âm).
*   **Trả (Paid Amount)**: Số tiền thực tế khách hàng đã thanh toán.
*   **Tháng (Billing Month)**: Định dạng thời gian `YYYYMM` giao dịch được hoàn thành (ví dụ: `202306`).
*   **Dịch vụ (Service Type)**: Mã loại dịch vụ viễn thông được cung cấp (ví dụ: `BRCD` - Băng rộng cố định, `DIDONG` - Di động).

**Ví dụ dữ liệu:**
```
Mã đơn vị,Mã thanh toán,Tên khách hàng,Địa chỉ,Phát sinh,Trả,Tháng,Dịch vụ
200,TNH-17-0034344,Lương Thị Bích,"Ấp Trường, Xã Hảo Đước, Huyện Châu Thành, Tây Ninh",180000,180000,202306,BRCD
400,TNH-19-0016271,NGUYỄN VĂN ÁNH,Ấp Trường Đức Xã Trường Đông Hòa Thành,248999,248999,202306,BRCD
```

---

## 5. Chi tiết các Ca sử dụng (Use Cases)

### Use Case 1: Tối ưu hóa truy vấn tồn tại (Membership Query)
Nằm tại `TelcoData/usecase1`. Demo quy trình kiểm tra mã thanh toán có tồn tại trong hệ thống hay không:
1.  Nạp dữ liệu từ file CSV vào bảng trong cơ sở dữ liệu PostgreSQL.
2.  Đọc cột `Mã thanh toán` và đưa vào Bloom Filter của `BloomFilterProcess`.
3.  **Luồng truy vấn**: Khi khách hàng truy vấn mã giao dịch:
    *   **Bước 1**: Kiểm tra trên Bloom Filter trước thông qua API của C++ process.
    *   **Bước 2**: Nếu Bloom Filter trả về `false` (chắc chắn không tồn tại), hệ thống trả về kết quả ngay lập tức mà không cần truy vấn vào PostgreSQL. Tiết kiệm tài nguyên đọc ổ đĩa/DB.
    *   **Bước 3**: Nếu Bloom Filter trả về `true` (có khả năng tồn tại), hệ thống thực hiện truy vấn xuống PostgreSQL để lấy dữ liệu chính xác (để phòng tránh False Positive).

### Use Case 2: Tối ưu gom cụm khoảng giá trị (Range Aggregation)
Nằm tại `TelcoData/usecase2`. Demo gom cụm cước phí phát sinh (`Phát sinh` / `accrued_amount`):
1.  Khởi tạo cấu trúc chỉ mục phân tán **RangeLH (Range Linear Hashing)** trên `BloomFilterProcess`.
2.  Đưa các cặp khóa (số tiền phát sinh dạng số nguyên 64-bit không dấu) vào cấu trúc chỉ mục RangeLH.
3.  Thực hiện các phép toán gom cụm khoảng như `sum`, `count`, `max`, `min` trực tiếp trên RangeLH qua API và so sánh tốc độ cũng như kết quả với câu lệnh `SELECT SUM(...) WHERE accrued_amount BETWEEN ...` của cơ sở dữ liệu PostgreSQL.

---

## 6. Giao thức HTTP API của Lõi C++ (BloomFilterProcess)

Mặc định chạy tại cổng `8080`.

### A. Nhóm API cho Bloom Filter (`/bloom/*`)

*   **Khởi tạo Bloom Filter**: `POST /bloom/create`
    *   *Body*: `{"bfName": string, "expectedValues": number, "bloomType": "standard" | "counting", "falsePositiveProbability"?: number}`
*   **Thêm phần tử**: `POST /bloom/add` hoặc `POST /add`
    *   *Body*: `{"bfName": "users", "data": "apple"}`
*   **Kiểm tra phần tử**: `GET /bloom/might-contain?bfName=users&data=apple` hoặc `GET /might-contain`
    *   *Phản hồi*: `true` hoặc `false`
*   **Xóa phần tử (Chỉ hỗ trợ Counting Bloom Filter)**: `POST /bloom/remove` hoặc `POST /remove`
    *   *Body*: `{"bfName": "users", "data": "apple"}`
*   **Nạp hàng loạt khóa tuần tự nhanh (Bulk Bench)**: `POST /bloom/bench-load-sequential`
    *   *Body*: `{"bfName": string, "from": number, "to": number, "keyWidth"?: number}`

### B. Nhóm API cho Chỉ mục Gom cụm Khoảng (`/rangelh/*`)

*   **Khởi tạo RangeLH**: `POST /rangelh/create`
    *   *Body*: Khởi tạo cấu trúc RangeLH với các thông số cấu hình cụ thể.
*   **Thêm khóa**: `POST /rangelh/add` hoặc `POST /rangelh/add-bulk` (thêm nhiều khóa cùng lúc để tối ưu băng thông).
    *   *Body (Add)*: `{"bfName": string, "key": string}`
    *   *Body (Bulk)*: `{"bfName": string, "keys": string[]}`
*   **Xóa khóa**: `POST /rangelh/remove`
    *   *Body*: `{"bfName": string, "key": string}`
*   **Truy vấn điểm (Point Query)**: `GET /rangelh/point-query?bfName=<name>&key=<value>`
*   **Truy vấn khoảng (Range Query)**: `GET /rangelh/range-query?bfName=<name>&from=<min>&to=<max>`
*   **Gom cụm khoảng (Aggregation)**: `GET /rangelh/aggregate?bfName=<name>&from=<min>&to=<max>&op=<count|sum|avg|min|max>`

---

## 7. Quy trình Kiểm thử và Biên dịch Báo cáo

*   **Kiểm thử đơn vị C++**: Chạy `ctest --test-dir build` tại thư mục `BloomFilterProcess`.
*   **Kiểm thử hệ thống tích hợp (System Testing)**:
    Nằm tại `BloomFilterLibraryTest`. Harness test tự động biên dịch `BloomFilterProcess`, chạy daemon, gọi API từ `BloomFilterDriver` để kiểm tra toàn bộ luồng hoạt động từ Driver tới Process.
    ```bash
    cd BloomFilterLibraryTest
    npm install
    npm run test:system
    ```
*   **Biên dịch Báo cáo (Report)**:
    Thư mục `Report` chứa mã nguồn LaTeX cho báo cáo đồ án tốt nghiệp. Sử dụng script biên dịch ở thư mục gốc:
    ```bash
    ./report-compile
    ```
