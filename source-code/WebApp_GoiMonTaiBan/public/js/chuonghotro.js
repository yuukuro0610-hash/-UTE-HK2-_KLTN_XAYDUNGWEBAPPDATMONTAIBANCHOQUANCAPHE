// public/js/admin-notifications.js

let currentCalls = [];
let callModalInstance = null;
let audioCtx;
let soundInterval = null; // Biến quản lý việc lặp lại âm thanh

// 1. Mở khóa Audio Context khi Admin click lần đầu vào trang
document.addEventListener('click', () => {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}, { once: true });

// 2. Hàm tạo âm thanh "Ting Ting" giả lập
function playTingTing() {
    if (!audioCtx || audioCtx.state === 'suspended') return;

    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); 
    oscillator.frequency.setValueAtTime(1100, audioCtx.currentTime + 0.1); 

    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(1, audioCtx.currentTime + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + 0.5);
}

// 3. Hàm kiểm tra Server và điều khiển âm thanh lặp lại
function checkServerCalls() {
    fetch('/admin/api/check-calls')
    .then(res => res.json())
    .then(data => {
        currentCalls = data.calls || [];
        const bellEl = document.getElementById('floatingBell');
        const countEl = document.getElementById('callCount');

        if (currentCalls.length > 0) {
            // Có bàn gọi: Bật hiệu ứng rung và hiện số lượng
            bellEl.classList.add('alerting');
            countEl.innerText = currentCalls.length;
            countEl.style.display = 'block';
            
            // LOGIC LẶP LẠI: Nếu chưa có bộ đếm âm thanh thì tạo mới (cứ 5 giây kêu 1 lần)
            if (!soundInterval) {
                playTingTing(); // Kêu ngay lập tức phát đầu tiên
                soundInterval = setInterval(playTingTing, 5000); 
            }
        } else {
            // Không còn ai gọi: Tắt hiệu ứng và DỪNG kêu
            bellEl.classList.remove('alerting');
            countEl.style.display = 'none';
            
            if (soundInterval) {
                clearInterval(soundInterval);
                soundInterval = null;
            }
        }
    });
}

// Chạy kiểm tra định kỳ mỗi 3 giây
checkServerCalls();
setInterval(checkServerCalls, 3000);

// 4. Các hàm xử lý giao diện Modal
function openCallModal() {
    if (currentCalls.length === 0) return;
    const listContainer = document.getElementById('callListContainer');
    listContainer.innerHTML = currentCalls.map(table => `
        <div class="d-flex justify-content-between align-items-center bg-light p-3 rounded-3 mb-2 border">
            <h5 class="m-0 fw-bold text-danger">Bàn ${table}</h5>
            <button class="btn btn-success fw-bold px-4 rounded-pill" onclick="resolveCall('${table}')">
                <i class="fas fa-check me-2"></i> Xong
            </button>
        </div>
    `).join('');
    
    if (!callModalInstance) {
        callModalInstance = new bootstrap.Modal(document.getElementById('callAlertModal'));
    }
    callModalInstance.show();
}

function resolveCall(tableId) {
    fetch('/admin/api/clear-call', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ tableId: tableId })
    }).then(() => {
        currentCalls = currentCalls.filter(id => id !== tableId);
        checkServerCalls(); // Cập nhật lại trạng thái chuông ngay lập tức
        
        if (currentCalls.length === 0) {
            callModalInstance.hide();
        } else {
            openCallModal();
        }
    });
}