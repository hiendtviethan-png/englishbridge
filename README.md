# EnglishBridge – Tiếng Anh giao tiếp Lớp học & Gia đình

Công cụ tự học tiếng Anh giao tiếp **30 hoặc 60 ngày** (trình độ tăng dần A2 → B1), dành cho giáo viên dùng trên lớp với học sinh cấp 3 và nói chuyện với con ở nhà.

## Tính năng
- **30 bài học** theo 3 giai đoạn: A2 (bài 1–10), A2+ (bài 11–20), B1 (bài 21–30).
- Mỗi ngày có 2 đoạn hội thoại mẫu kèm bản dịch: 🏫 ở lớp học và 🏠 ở nhà với con trai lớp 3, con gái lớp 7.
- Nghe đọc mẫu (chọn tốc độ), **shadowing**, nói lại bằng micro và **chấm phát âm** theo từng từ.
- Mẫu câu chìa khóa, thẻ ôn (nhìn tiếng Việt → nói tiếng Anh), thử thách nói, checklist mỗi ngày.
- Lộ trình 60 ngày: mỗi bài chia 2 ngày, gồm Học mới và Ôn & thực hành.
- **Nhắc lịch**: chuỗi ngày học 🔥, báo ngày cần học bù, chuông nhắc khi đến giờ học, tải **lịch .ics** để nhập vào Google Calendar / iPhone.

## Cách dùng
Mở trang bằng **Chrome hoặc Edge** (để dùng micro và chấm phát âm). Lần đầu mở, chọn lộ trình, ngày bắt đầu, giờ học và tên hai con. Tiến độ được lưu trên trình duyệt của máy đang dùng.

Mọi câu đã được thu sẵn thành file MP3 giọng đọc tự nhiên trong thư mục `audio/`, nên nghe được trên mọi điện thoại và trình duyệt (Safari, Chrome, Samsung Internet, trình duyệt trong Zalo/Facebook). Nút **🎧 Nghe cả bài** phát liên tục cả bài.

Nội dung bài học nằm trong `data.js` và có thể sửa trực tiếp. Sau khi sửa, chạy `python tools/gen_audio.py` để thu lại giọng đọc cho các câu mới (cần `pip install edge-tts json5`). Câu nào chưa có file MP3 sẽ được đọc bằng giọng của trình duyệt.

## Người biên soạn
**ThS. Dương Thị Thu Hiền** – Giáo viên Tin học, Trường THPT Trần Suyền, Phú Hòa 2, Đắk Lắk
Điện thoại: 035.3036.999
