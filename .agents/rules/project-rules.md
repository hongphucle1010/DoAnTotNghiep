---
trigger: always_on
---

Hiện tại có 3 thư mục:
BloomFilterProcess: Chương trình chạy BloomFilter
BloomFilterApplication: Ứng dụng có áp dụng BloomFilter (bằng cách gọi tới BloomFilterProcess). Viết bằng TypeScript + Express.js
BloomFilterDriver: Library để application gọi tới process. Application sẽ dùng thư viện này

3 thư mục này đều liên quan nhau, nhưng cách triển khai thì không bao giờ để chung như vậy (khác biệt giữa dev time và deploy time).
Vậy nên không bao giờ ràng buộc 3 thư mục này với nhau.

\*\* Update 4/5/2026:
Thư mục BloomFilterLibraryTest được tạo ra để test thử BloomFilterDriver và BloomFilterProcess.
Thư mục Report được tạo ra để viết report về project, bằng LaTeX.

\*\* Update 8/5/2026:
Thư mục resource gồm các tài liệu liên quan đến dự án. Riêng file Thesis_Win.pdf không liên quan đến đồ án, nhưng rất quan trọng, vì đó là bài đồ án mẫu, cần dựa theo để viết văn phong đồ án cho hợp lý.
Thư mục report gồm các file LaTeX để viết report về project.
Script compile report là report-compile.

\*\* Update 10/5/2026:
Đề tài của dự án là: Nghiên cứu và phát triển giải pháp xử lý và truy vấn dữ liệu dòng cho công ty viễn thông dùng Bloom Filter

Mô tả:
Xử lý và truy vấn dữ liệu dòng theo thời gian mất nhiều thời gian nên gây ra nhiều hạn chế trong việc phân tích và trực quan hoá.
Đề tài này hướng đến nghiên cứu và phát triển một giải pháp xử lý & truy vấn dữ liệu dòng ứng dụng cho công ty viễn thông (Telco).
Giải pháp dùng kỹ thuật Bloom Filter để tạo ra một lớp dữ liệu mới cho phép thực hiện một số phép tính nhanh hơn so với thực thi trên tập dữ liệu thô. Việc xây dựng lớp dữ liệu cũng như các thuật toán dùng Bloom Filter giải quyết được yêu cầu dữ liệu được cập nhật liên tục theo thời gian.

\*\* Update 10/5/2026:
Thư mục TelcoData được tạo ra để chứa dữ liệu dòng của công ty viễn thông.

The dataset consists of several key attributes:
• Unit ID (Mã đơn vị): A numerical identifier representing the specific busi-
ness unit responsible for the customer.
• Payment ID (Mã thanh toán): A unique alphanumeric string identify a cus-
tomer transaction.
• Customer Name (Tên khách hàng): A variable-length string field containing
full names in Vietnamese of customers.
83
• Address (Địa chỉ): A long-form string attribute containing hierarchical ge-
ographic data to represent the addresses of customers.
• Accrued Amount (Phát sinh): A non-negative numerical value representing
the total service cost calculated for the specific billing cycle.
• Paid Amount (Trả): A numerical value representing the actual amount of
money collected from the customer.
• Billing Month (Tháng): A temporal identifier stored in a fixed YYYYMM
string format to represent when the transaction completed.
• Service Type (Dịch vụ): A short categorical code representing the type of
services provided for customers.

Ví dụ:
Mã đơn vị Mã thanh toán Tên khách hàng Địa chỉ Phát sinh Trả Tháng Dịch vụ
200 TNH-17-0034344 Lương Thị Bích Ấp Trường, Xã Hảo Đước, Huyện Châu Thành, Tây Ninh 180000 180000 202306 BRCD
400 TNH-19-0016271 NGUYỄN VĂN ÁNH Ấp Trường Đức Xã Trường Đông Hòa Thành 248999 248999 202306 BRCD
100 TNH-16-0050007 Trần Thị Mỹ 27-hẻn 11-đường Trần Văn Trà, Ấp Giồng Tre, Xã Bình Minh, Thành Phố Tây Ninh, Tây Ninh 263102 263102 202306 BRCD
