# kit/ — khung xương & động tác cho bé gái 3D (hero3d.js)

- `rig.json`: khung xương 23 khớp và 14 động tác (đứng, đi, chạy, đánh 3 nhịp, phép, trúng đòn, ngã, đứng dậy, reo mừng, nhảy, suy nghĩ),
  lấy từ **KayKit – Adventurers Character Pack 1.0** của Kay Lousberg (kaylousberg.com), giấy phép **CC0 1.0** (dùng tự do, không bắt buộc ghi công).
  Chỉ lấy khung xương và động tác; hình dáng nhân vật do game tự dựng.
- `girl_face.webp`, `girl_face_joy.webp`: mặt cắt từ tranh vẽ tay của game (game-concept), dán lên mặt nhân vật 3D.
- `girl.vrm`: bé gái anh Định nặn bằng **VRoid Studio** 2.17.1 (VRM 1.0, ~31 nghìn tam giác). Bản trong game đã làm nhẹ bằng `tools/vrm/slim_vrm.py`
  (ảnh PNG → WebP, bỏ ảnh đại diện, chỉ giữ 14 hình biến dạng mặt mà biểu cảm dùng): 11,9 MB → 3,4 MB, hình như cũ.
  Mẫu do anh Định giữ bản quyền. Nạp được VRM 0.x lẫn 1.0. Có file này thì game dùng bé gái VRoid (vrm.js),
  tự gắn 14 động tác ở trên, tô toon, viền, biểu cảm và tóc đung đưa; không có thì dùng bé gái hero3d.js như cũ. Thêm `?vrm=0` vào địa chỉ game để xem bản cũ.
- `girl.json`: chỉnh bé gái VRoid không cần sửa code. `haTay` = số độ khép tay (0 = tay dang như động tác gốc KayKit, 40 = buông cạnh người, tối đa 60). `dungYen` = dáng khi đứng yên: `"chongCam"` (đứng thẳng, tay phải chống cằm suy nghĩ, tay trái đỡ khuỷu) (cùng vài dáng khác: đan tay trước bụng, chắp tay sau lưng, vươn vai; đứng yên chừng 7 đến 13 giây thì đổi ngẫu nhiên, đang nghĩ bài thì chống cằm) hoặc `"kaykit"` (dáng đứng cũ). `diChay` = `"moi"` (đi, chạy, ăn mừng làm lại cho dáng người mảnh: bước đặt gót, hông nhún, tay đánh ngược chân) hoặc `"kaykit"` (động tác cũ). Mọi động tác đều có lớp chống xuyên: game đo khối thân, đầu, tóc, đùi từ chính file VRM và mỗi khung hình đẩy tay ra ngoài nếu lọt vào (hàm `guard` trong `vrm.js`); đổi dáng đứng thì hạ tay xuống trước rồi mới vào dáng mới.
  Nên xuất nhẹ: khoảng 20 nghìn tam giác trở xuống, ảnh gộp 1024, file dưới 6 MB.
- `boy.vrm`: bé trai anh Định nặn bằng **VRoid Studio** (VRM 1.0, ~37 nghìn tam giác, áo sơ mi trắng, quần xám, tóc nâu ngắn), làm nhẹ bằng `tools/vrm/slim_vrm.py`: 14,4 MB → 3,7 MB.
  Mẫu do anh Định giữ bản quyền. Có file này thì học sinh chọn bé trai thấy bé trai VRoid, cùng 14 động tác, dáng đứng và lớp chống xuyên như bé gái; không có thì dùng bé trai cũ (hero.js).
  `boy.json` chỉnh giống `girl.json`. Kiểu tóc, màu tóc học sinh chọn không áp lên bé VRoid.
