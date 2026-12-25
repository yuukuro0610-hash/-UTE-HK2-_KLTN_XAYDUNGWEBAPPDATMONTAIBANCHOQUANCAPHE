// Biến toàn cục để nhớ xem admin đang mở bảng QR của Bàn nào
let currentTableIdForQR = null;

function generateQR(tableId, tableNumber) {
    currentTableIdForQR = tableId; // Lưu ID bàn lại để lát nữa cập nhật
    
    document.getElementById('qrTableName').innerText = 'BÀN ' + tableNumber;
    const qrImage = document.getElementById('qrCodeImage');
    const loading = document.getElementById('qrLoading');
    const downloadButton = document.getElementById('btnDownloadQR');
    if (downloadButton) downloadButton.disabled = true; // Cho phép tải QR khi đã có ảnh
    
    qrImage.style.display = 'none';
    loading.style.display = 'inline-block';
    
    // NHỚ ĐỔI IP Ở ĐÂY NẾU MUỐN QUÉT BẰNG ĐIỆN THOẠI
    const myIP = '192.168.1.130'; 
    const domain = window.location.hostname === 'localhost' ? myIP : window.location.hostname;
    const port = window.location.port ? ':' + window.location.port : '';
    
    const orderUrl = `http://${domain}${port}/menu?table=${tableId}`;
    const apiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(orderUrl)}`;
    
    qrImage.onload = function() {
        loading.style.display = 'none';
        qrImage.style.display = 'inline-block';
        if (downloadButton) downloadButton.disabled = false;
    };
    qrImage.onerror = function() {
        loading.style.display = 'none';
        alert('Không thể tạo mã QR. Vui lòng kiểm tra kết nối Internet và thử lại.');
    };
    qrImage.src = apiUrl;
}

// Hàm 2: Thay vì in bill thực tế, chúng ta hiển thị thông báo và cập nhật Database
function confirmPrintAndOccupy() {
    if (confirm("Giả lập In QR thành công! Bạn có muốn mở bàn này (đổi sang 'Đang có khách') không?")) {
        // Gửi lệnh lên Server để đổi status trong MySQL
        fetch(`/admin/tables/${currentTableIdForQR}/occupy`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        })
        .then(res => res.json())
        .then(data => {
            if(data.success) {
                // F5 lại trang để thấy bàn chuyển sang màu đen
                window.location.reload();
            } else {
                alert("Lỗi cập nhật CSDL!");
            }
        });
    }
}

// Hàm 3: Xử lý khi bấm nút "Trả bàn"
function clearTable(tableId) {
    if (confirm("Khách đã thanh toán và dọn bàn. Xác nhận đưa bàn về trạng thái 'Trống'?")) {
        // Gửi lệnh lên Server để đổi status về 'trống'
        fetch(`/admin/tables/${tableId}/clear`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        })
        .then(res => res.json())
        .then(data => {
            if(data.success) {
                // F5 lại trang để thấy bàn chuyển lại màu trắng
                window.location.reload();
            } else {
                alert("Lỗi cập nhật CSDL!");
            }
        });
    }
}
// =========================================================
// HÀM 4: IN LẠI MÃ QR (Dành cho bàn đã có khách)
// =========================================================
function reprintQR(tableId, tableNumber) {
    const myIP = '192.168.1.130'; 
    
    const domain = window.location.hostname === 'localhost' ? myIP : window.location.hostname;
    const port = window.location.port ? ':' + window.location.port : '';
    const orderUrl = `http://${domain}${port}/menu?table=${tableId}`;
    const apiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(orderUrl)}`;
    
    document.getElementById('qrTableName').innerText = 'BÀN ' + tableNumber;
    const qrImage = document.getElementById('qrCodeImage');
    qrImage.onload = () => {
        const downloadButton = document.getElementById('btnDownloadQR');
        if (downloadButton) downloadButton.disabled = false;
    };
    qrImage.onerror = () => alert('Không thể tải mã QR. Vui lòng kiểm tra kết nối Internet.');
    qrImage.src = apiUrl;
    qrImage.style.display = 'inline-block';
    document.getElementById('qrLoading').style.display = 'none';
    const downloadButton = document.getElementById('btnDownloadQR');
    if (downloadButton) downloadButton.disabled = true;

    // ĐỔI NÚT: Giấu nút Mở bàn đi, Hiện nút In lại lên
    const btnConfirmOpen = document.getElementById('btnConfirmOpen');
    const btnReprintOnly = document.getElementById('btnReprintOnly');
    
    if (btnConfirmOpen) btnConfirmOpen.style.display = 'none';         // Giấu nút Mở bàn
    if (btnReprintOnly) btnReprintOnly.style.display = 'inline-block'; // Hiện nút In lại

    const qrModal = bootstrap.Modal.getOrCreateInstance(document.getElementById('qrModal'));
    qrModal.show();
}

// Tải ảnh QR từ dịch vụ tạo mã về máy dưới dạng PNG.
async function downloadQRCodePNG() {
    const qrImage = document.getElementById('qrCodeImage');
    const tableName = document.getElementById('qrTableName')?.innerText || 'QR';
    if (!qrImage || !qrImage.src || !qrImage.complete || qrImage.naturalWidth === 0) {
        alert('Mã QR chưa sẵn sàng. Vui lòng đợi mã hiển thị rồi thử lại.');
        return;
    }

    const button = document.getElementById('btnDownloadQR');
    if (button) button.disabled = true;
    try {
        const response = await fetch(qrImage.src);
        if (!response.ok) throw new Error('Không tải được ảnh QR');
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `${tableName.toLowerCase().replace(/[^a-z0-9-]+/gi, '-')}-qr.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (error) {
        console.error('Không thể tải mã QR PNG:', error);
        alert('Không tải được ảnh PNG. Hãy kiểm tra kết nối Internet rồi thử lại.');
    } finally {
        if (button) button.disabled = false;
    }
}
/*
// =========================================================
// HÀM 5: GIẢ LẬP XÁC NHẬN IN (Chỉ dùng cho In lại)
// =========================================================
function printQRCodeOnly() {
    alert("Đã xác nhận in mã QR thành công!");
    const qrModal = bootstrap.Modal.getInstance(document.getElementById('qrModal'));
    if (qrModal) {
        qrModal.hide();
    }
}
*/
// =========================================================
// Thay đổi thay hàm  Thay hàm printQRCodeOnly() ở cuối public/js/qr-code.js 
// để có thể in lại mã QR và có thể in được ban đầu lệnh printQRCodeOnly() chỉ hiện thồn báo
// =========================================================
function printQRCodeOnly() {
    const qrImage = document.getElementById('qrCodeImage');
    const tableName =
        document.getElementById('qrTableName')?.innerText || 'Mã QR gọi món';

    if (!qrImage || !qrImage.src) {
        alert('Không có mã QR để in!');
        return;
    }

    const printWindow = window.open('', '_blank', 'width=600,height=700');

    if (!printWindow) {
        alert('Trình duyệt đã chặn cửa sổ in. Hãy cho phép cửa sổ bật lên rồi thử lại.');
        return;
    }

    printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="vi">
        <head>
            <meta charset="UTF-8">
            <title>${tableName}</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    text-align: center;
                    padding: 32px;
                }

                img {
                    width: 300px;
                    height: 300px;
                    object-fit: contain;
                }

                @media print {
                    body { padding: 10mm; }
                    img { width: 75mm; height: 75mm; }
                }
            </style>
        </head>
        <body>
            <h1>${tableName}</h1>
            <p>Quét mã QR để xem thực đơn và đặt món</p>
            <img src="${qrImage.src}" alt="Mã QR gọi món">

            <script>
                const qr = document.querySelector('img');
                qr.onload = () => setTimeout(() => window.print(), 300);
                qr.onerror = () => {
                    document.body.innerHTML =
                        '<p>Không tải được ảnh QR. Vui lòng thử lại.</p>';
                };
            <\/script>
        </body>
        </html>
    `);

    printWindow.document.close();
}

async function downloadQRCodePNG() {
    const qrImage = document.getElementById('qrCodeImage');
    const tableName =
        document.getElementById('qrTableName')?.innerText || 'QR';
    const button = document.getElementById('btnDownloadQR');

    if (!qrImage || !qrImage.src || !qrImage.complete || !qrImage.naturalWidth) {
        alert('Mã QR chưa sẵn sàng. Vui lòng đợi rồi thử lại.');
        return;
    }

    try {
        if (button) button.disabled = true;

        const response = await fetch(qrImage.src);

        if (!response.ok) {
            throw new Error('Không tải được ảnh QR');
        }

        const blob = await response.blob();
        const imageUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = imageUrl;
        link.download =
            `${tableName.toLowerCase().replace(/[^a-z0-9-]+/gi, '-')}-qr.png`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(imageUrl), 1000);
    } catch (error) {
        console.error('Lỗi tải QR PNG:', error);
        alert('Không tải được ảnh PNG. Hãy kiểm tra kết nối Internet rồi thử lại.');
    } finally {
        if (button) button.disabled = false;
    }
}