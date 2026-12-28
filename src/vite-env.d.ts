/// <reference types="vite/client" />

// Địa chỉ IP mạng LAN tự phát hiện bởi Vite để tạo mã QR mở trực tiếp trên điện thoại cùng Wi-Fi
declare const __LAN_IP__: string;

// Mã phiên bản của lần build hiện tại (đối chiếu với version.json để báo cập nhật mới)
declare const __APP_BUILD_ID__: string;
