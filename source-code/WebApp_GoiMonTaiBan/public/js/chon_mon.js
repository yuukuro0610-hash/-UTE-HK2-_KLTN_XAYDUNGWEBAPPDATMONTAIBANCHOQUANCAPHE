// =========================================================
// LOGIC ĐIỀU KHIỂN GIAO DIỆN CUỘN (SCROLL & HIGHLIGHT)
// =========================================================
function scrollToCategory(catId, btnElement) {
    window.removeEventListener('scroll', autoHighlightCategory);
    document.querySelectorAll('.cat-btn').forEach(btn => btn.classList.remove('active'));
    btnElement.classList.add('active');
    btnElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });

    const element = document.getElementById(catId);
    const headerOffset = 180; 
    const elementPosition = element.getBoundingClientRect().top;
    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

    window.scrollTo({ top: offsetPosition, behavior: "smooth" });
    setTimeout(() => { window.addEventListener('scroll', autoHighlightCategory); }, 600);
}

function autoHighlightCategory() {
    const menuSections = document.querySelectorAll('.menu-section');
    const scrollPosition = window.scrollY + 180;

    menuSections.forEach(section => {
        const top = section.offsetTop;
        const height = section.offsetHeight;
        const id = section.getAttribute('id');

        if (scrollPosition >= top && scrollPosition < top + height) {
            const activeBtn = document.querySelector(`.cat-btn[onclick*="${id}"]`);
            if (activeBtn && !activeBtn.classList.contains('active')) {
                document.querySelectorAll('.cat-btn').forEach(btn => btn.classList.remove('active'));
                activeBtn.classList.add('active');
                activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }
        }
    });
}
window.addEventListener('scroll', autoHighlightCategory);

// Tìm món theo tên, không phân biệt chữ hoa/thường và dấu tiếng Việt.
function filterCustomerMenu() {
    const input = document.getElementById('menuSearch');
    if (!input) return;

    const keyword = normalizeMenuSearch(input.value);
    let visibleProducts = 0;

    document.querySelectorAll('.menu-section').forEach(section => {
        let visibleInSection = 0;

        section.querySelectorAll('.product-card').forEach(card => {
            const name = normalizeMenuSearch(
                card.querySelector('.product-name')?.textContent || ''
            );
            const matches = name.includes(keyword);
            card.style.display = matches ? '' : 'none';
            if (matches) visibleInSection++;
        });

        section.style.display = visibleInSection > 0 ? '' : 'none';
        visibleProducts += visibleInSection;
    });

    const emptyMessage = document.getElementById('menuSearchEmpty');
    if (emptyMessage) {
        emptyMessage.style.display = visibleProducts === 0 ? 'block' : 'none';
    }
}

function normalizeMenuSearch(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('vi')
        .replace(/đ/g, 'd')
        .trim();
}

document.getElementById('menuSearch')?.addEventListener('input', filterCustomerMenu);

// Gợi ý topping theo ID món trong dữ liệu mẫu menucoffe.sql.
// Mỗi mảng chứa ID topping; đây chỉ là gợi ý, không tự tích topping.
// ID món: danh sách ID topping được gợi ý.
// Theo dữ liệu hiện có trong database của bạn.
const toppingRecommendationsByProduct = {
    1: [2, 3, 4],       // Trà sữa
    2: [3, 4, 6],       // Trà sữa Trân châu tươi
    3: [2, 4, 6],       // Trà sữa Olong
    4: [10, 4, 2],      // Trà sữa Kem mật thốt nốt
    5: [11, 12],        // Đá me hạt đác
    6: [12, 11, 4],     // Trà dừa tươi
    7: [12, 5, 8],      // Xoài dừa đá xay
    8: [6, 7, 13],      // Cà phê đen
    9: [5, 8, 6],       // Bạc xỉu
    10: [5, 8],         // Cà phê sữa
    11: [6, 8],         // Cà phê Latte
    12: [2, 4, 3],      // Sữa tươi đường đen trân châu tươi
    13: [11, 13],       // Rau má đậu xanh
    14: [3, 4, 6],      // Trà xanh Latte
    15: [5, 6],         // Cà phê muối
    16: [6, 7, 13],     // Cà phê đen
    26: [2, 11, 12]     // Bơ dầm dừa
};

function showToppingSuggestions(product) {
    const suggestionElement = document.getElementById('toppingSuggestion');
    if (!suggestionElement) return;

    // Xóa phần tô sáng của món trước đó
    document.querySelectorAll('.topping-label').forEach(label => {
        label.classList.remove('is-recommended');
    });

    // Danh mục 4 là món ăn; popup hiện ẩn tùy chọn topping cho danh mục này
    if (!product || product.categoryId === 4) {
        suggestionElement.textContent = '';
        return;
    }

    const suggestedIds = toppingRecommendationsByProduct[product.id] || [];

    // Chỉ lấy các topping hiện có và đang được hiển thị
    const availableToppings = suggestedIds
        .map(id => document.querySelector(
            `input[name="optTopping"][value="${id}"]`
        ))
        .filter(Boolean);

    availableToppings.forEach(input => {
        input.closest('.topping-label')?.classList.add('is-recommended');
    });

    const toppingNames = availableToppings.map(input => input.dataset.name);

    suggestionElement.textContent = toppingNames.length
        ? `Gợi ý cho ${product.name}: ${toppingNames.join(', ')}. Chạm vào topping để chọn.`
        : 'Chưa có topping gợi ý cho món này.';
}
// =========================================================
// LOGIC XỬ LÝ BOTTOM SHEET CHỌN THUỘC TÍNH MÓN
// =========================================================
let currentEditingProduct = null;
let modalQty = 1;
let cart = JSON.parse(localStorage.getItem('coffee_cart_temp')) || [];
let editingCartIndex = -1;

// Lắng nghe khi trang web tải xong để lập tức vẽ lại thanh giỏ hàng nổi lên màn hình
document.addEventListener("DOMContentLoaded", function() {
    updateFloatingCart();
});

function openOptionsModal(btn) {
    editingCartIndex = -1; // Reset về trạng thái Thêm Mới
    document.querySelector('#bottomSheet .confirm-btn').innerHTML = `Thêm vào giỏ - <span id="bsTotalBtn">0 đ</span>`;
    currentEditingProduct = {
        id: parseInt(btn.getAttribute('data-id')),
        name: btn.getAttribute('data-name'),
        categoryId: parseInt(btn.getAttribute('data-category')),
        priceM: parseInt(btn.getAttribute('data-pricem')),
        priceL: btn.getAttribute('data-pricel') ? parseInt(btn.getAttribute('data-pricel')) : null
    };

    showToppingSuggestions(currentEditingProduct);

    modalQty = 1;
    document.getElementById('modalQuantity').innerText = modalQty;
    document.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = false);
    document.querySelector('input[name="optSize"][value="M"]').checked = true;
    document.querySelector('input[name="optSugar"][value="100%"]').checked = true;
    document.querySelector('input[name="optIce"][value="vừa"]').checked = true;
    document.getElementById('bsName').innerText = currentEditingProduct.name;

    const drinkOptionsDiv = document.getElementById('drinkOptions');
    if (currentEditingProduct.categoryId === 4) {
        drinkOptionsDiv.style.display = 'none';
    } else {
        drinkOptionsDiv.style.display = 'block';
        if (currentEditingProduct.priceL) {
            document.getElementById('optSizeLContainer').style.display = 'inline-block';
            document.getElementById('diffPriceL').innerText = (currentEditingProduct.priceL - currentEditingProduct.priceM).toLocaleString('vi-VN');
        } else {
            document.getElementById('optSizeLContainer').style.display = 'none';
        }
    }

    updateModalPrice();
    document.getElementById('modalOverlay').classList.add('show');
    setTimeout(() => document.getElementById('bottomSheet').classList.add('show'), 10);
}

function closeOptionsModal() {
    document.getElementById('bottomSheet').classList.remove('show');
    setTimeout(() => document.getElementById('modalOverlay').classList.remove('show'), 300);
}

function changeQuantity(amount) {
    modalQty += amount;
    if (modalQty < 1) modalQty = 1;
    document.getElementById('modalQuantity').innerText = modalQty;
    updateModalPrice();
}

function updateModalPrice() {
    if (!currentEditingProduct) return;
    let basePrice = currentEditingProduct.priceM;
    if (currentEditingProduct.categoryId !== 4) {
        const selectedSize = document.querySelector('input[name="optSize"]:checked').value;
        if (selectedSize === 'L' && currentEditingProduct.priceL) basePrice = currentEditingProduct.priceL;
    }

    let toppingsPrice = 0;
    if (currentEditingProduct.categoryId !== 4) {
        document.querySelectorAll('input[name="optTopping"]:checked').forEach(cb => {
            toppingsPrice += parseInt(cb.getAttribute('data-price'));
        });
    }

    const itemTotalPrice = basePrice + toppingsPrice;
    const finalTotal = itemTotalPrice * modalQty;
    document.getElementById('bsPrice').innerText = itemTotalPrice.toLocaleString('vi-VN') + ' đ';
    document.getElementById('bsTotalBtn').innerText = finalTotal.toLocaleString('vi-VN') + ' đ';
}

// =========================================================
// LOGIC THÊM, CẬP NHẬT GIỎ HÀNG CHUYÊN NGHIỆP
// =========================================================
function confirmAddToCart() {
    if (!confirm("Bạn có chắc chắn muốn thêm món nước này vào giỏ hàng không?")) {
        return; // Nếu khách bấm "Hủy", dừng luôn không làm gì tiếp theo
    }
    let selectedSize = 'N/A';
    let selectedSugar = '100%';
    let selectedIce = 'vừa';
    let selectedToppings = [];
    let itemPrice = currentEditingProduct.priceM;

    if (currentEditingProduct.categoryId !== 4) {
        selectedSize = document.querySelector('input[name="optSize"]:checked').value;
        selectedSugar = document.querySelector('input[name="optSugar"]:checked').value;
        selectedIce = document.querySelector('input[name="optIce"]:checked').value;
        
        if (selectedSize === 'L' && currentEditingProduct.priceL) itemPrice = currentEditingProduct.priceL;

        document.querySelectorAll('input[name="optTopping"]:checked').forEach(cb => {
            selectedToppings.push({
                id: parseInt(cb.value),
                name: cb.getAttribute('data-name'),
                price: parseInt(cb.getAttribute('data-price'))
            });
            itemPrice += parseInt(cb.getAttribute('data-price'));
        });
    }

    const toppingsIdStr = selectedToppings.map(t => t.id).sort().join('-');
    const configId = `${currentEditingProduct.id}_${selectedSize}_${selectedSugar}_${selectedIce}_${toppingsIdStr}`;

    const newItem = {
        configId: configId,
        productId: currentEditingProduct.id,
        name: currentEditingProduct.name,
        basePrice: itemPrice, 
        quantity: modalQty,
        size: selectedSize,
        sugar: selectedSugar,
        ice: selectedIce,
        toppings: selectedToppings
    };

    if (editingCartIndex !== -1) {
        // TRƯỜNG HỢP 1: ĐANG SỬA MÓN
        cart.splice(editingCartIndex, 1); // Rút món cũ ra khỏi giỏ
        
        // Kiểm tra xem cấu hình vừa sửa xong có bị trùng với ly nào khác đang có trong giỏ không
        const existIdx = cart.findIndex(item => item.configId === configId);
        if (existIdx !== -1) {
            cart[existIdx].quantity += modalQty; // Trùng thì gộp số lượng
        } else {
            cart.splice(editingCartIndex, 0, newItem); // Không trùng thì nhét lại vào đúng vị trí cũ
        }
        
        editingCartIndex = -1; // Sửa xong thì reset biến
        
        // Bật lại Popup Giỏ hàng cho khách xem kết quả
        setTimeout(() => openCartModal(), 400);

    } else {
        // TRƯỜNG HỢP 2: THÊM MỚI BÌNH THƯỜNG
        const existingItemIndex = cart.findIndex(item => item.configId === configId);
        if (existingItemIndex !== -1) {
            cart[existingItemIndex].quantity += modalQty;
        } else {
            cart.push(newItem);
        }
    }

    updateFloatingCart();
    closeOptionsModal();
    localStorage.setItem('coffee_cart_temp', JSON.stringify(cart));
}

function updateFloatingCart() {
    let totalItems = 0;
    let totalAmount = 0;
    cart.forEach(item => {
        totalItems += item.quantity;
        totalAmount += (item.basePrice * item.quantity);
    });

    document.getElementById('cartCount').innerText = totalItems;
    document.getElementById('cartTotal').innerText = totalAmount.toLocaleString('vi-VN') + ' đ';
    
    const floatingCart = document.getElementById('floatingCart');
    if (totalItems > 0) floatingCart.classList.add('show');
    else floatingCart.classList.remove('show');
}

// =========================================================
// LOGIC POPUP ĐIỀU KHIỂN & CHỈNH SỬA GIỎ HÀNG TẠI TRANG
// =========================================================
function goToCheckout() {
    if (cart.length === 0) return;
    openCartModal();
}

function openCartModal() {
    renderCartItems();
    document.getElementById('cartOverlay').classList.add('show');
    setTimeout(() => document.getElementById('cartSheet').classList.add('show'), 10);
}

function closeCartModal() {
    document.getElementById('cartSheet').classList.remove('show');
    setTimeout(() => document.getElementById('cartOverlay').classList.remove('show'), 300);
}

function renderCartItems() {
    const listContainer = document.getElementById('cartItemsList');
    listContainer.innerHTML = ''; 
    let totalAmount = 0;

    cart.forEach((item, index) => {
        totalAmount += (item.basePrice * item.quantity);
        
        let configText = `Size: ${item.size}`;
        if(item.sugar !== '100%') configText += ` | Đường: ${item.sugar}`;
        if(item.ice !== 'vừa') configText += ` | Đá: ${item.ice}`;
        if(item.toppings.length > 0) {
            configText += ` | +${item.toppings.map(t => t.name).join(', ')}`;
        }

        const itemHtml = `
            <div class="cart-item-row">
                <div class="cart-item-detail" onclick="openEditModal(${index})" title="Bấm để chỉnh sửa">
                    <p class="cart-item-name">${item.name} <i class="fas fa-edit ms-1" style="color:#dcdde1; font-size:0.8rem;"></i></p>
                    <p class="cart-item-sub">${configText}</p>
                    <p class="cart-item-price">${(item.basePrice * item.quantity).toLocaleString('vi-VN')} đ</p>
                </div>
                <div class="cart-item-actions">
                    <button class="btn-qty-small" onclick="changeCartQty(${index}, -1)">-</button>
                    <span style="font-weight: bold; font-size: 0.95rem;">${item.quantity}</span>
                    <button class="btn-qty-small" onclick="changeCartQty(${index}, 1)">+</button>
                    <button class="btn-delete-small" onclick="deleteCartItem(${index})"><i class="fas fa-trash-alt"></i></button>
                </div>
            </div>
        `;
        listContainer.innerHTML += itemHtml;
    });

    document.getElementById('popupCartTotal').innerText = totalAmount.toLocaleString('vi-VN') + ' đ';
}

function changeCartQty(index, amount) {
    cart[index].quantity += amount;
    if (cart[index].quantity <= 0) {
        deleteCartItem(index);
    } else {
        renderCartItems();
        updateFloatingCart(); 
    }
    localStorage.setItem('coffee_cart_temp', JSON.stringify(cart));
}

function deleteCartItem(index) {
    cart.splice(index, 1);
    renderCartItems();
    updateFloatingCart();
    if(cart.length === 0) closeCartModal();
    localStorage.setItem('coffee_cart_temp', JSON.stringify(cart));
}

function sendOrderToBackend(tableId) {
    if (cart.length === 0) {
        alert("Giỏ hàng của bạn đang trống!");
        return;
    }

    if (!confirm("Bạn xác nhận gửi đơn đặt món này đến quầy pha chế chứ?")) {
        return;
    }

    fetch('/api/place-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            tableId: tableId, 
            cartItems: cart 
        })
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            // Chỉ giữ lại một luồng duy nhất: Báo thành công và chuyển sang view-order
            alert("✅ Đặt món thành công!");
            cart = [];
            localStorage.removeItem('coffee_cart_temp'); // Đã sửa tên key cho khớp với phần khởi tạo của bạn
            window.location.href = '/view-order?table=' + tableId; 
        } else {
            alert("Lỗi: " + data.message);
        }
    })
    .catch(err => {
        console.error("Lỗi:", err);
        alert("Lỗi kết nối, không thể gửi đơn hàng!");
    });
}

// HÀM KIỂM TRA GIỚI HẠN 4 TOPPING
function handleToppingSelect(checkboxElement) {
    // Đếm xem hiện tại đang có bao nhiêu ô checkbox topping được tick
    const checkedToppings = document.querySelectorAll('input[name="optTopping"]:checked');
    
    if (checkedToppings.length > 4) {
        alert("⚠️ Bạn chỉ được chọn tối đa 4 loại Topping để đảm bảo ly nước được ngon nhất nhé!");
        checkboxElement.checked = false; // Bỏ tick cái món thứ 5 vừa chọn
    }
    
    // Gọi lại hàm tính tiền để cập nhật giá
    updateModalPrice();
}
// HÀM MỚI: MỞ BẢNG CHỈNH SỬA TỪ GIỎ HÀNG
function openEditModal(index) {
    const cartItem = cart[index];
    
    // 1. Tìm nút gốc của món này trên giao diện menu để lấy giá gốc
    const originalBtn = document.querySelector(`.add-btn[data-id="${cartItem.productId}"]`);
    if (!originalBtn) return alert("Lỗi: Không tìm thấy dữ liệu gốc của món này!");

    // 2. Mở bảng chọn như bình thường
    openOptionsModal(originalBtn);
    
    // 3. Ghi đè trạng thái sang Sửa món
    editingCartIndex = index;

    // 4. Đổ lại dữ liệu cũ khách đã chọn vào các ô
    modalQty = cartItem.quantity;
    document.getElementById('modalQuantity').innerText = modalQty;

    if (document.querySelector(`input[name="optSize"][value="${cartItem.size}"]`)) 
        document.querySelector(`input[name="optSize"][value="${cartItem.size}"]`).checked = true;
        
    if (document.querySelector(`input[name="optSugar"][value="${cartItem.sugar}"]`)) 
        document.querySelector(`input[name="optSugar"][value="${cartItem.sugar}"]`).checked = true;
        
    if (document.querySelector(`input[name="optIce"][value="${cartItem.ice}"]`)) 
        document.querySelector(`input[name="optIce"][value="${cartItem.ice}"]`).checked = true;

    // Đổ lại Topping
    const toppingIds = cartItem.toppings.map(t => t.id.toString());
    document.querySelectorAll('input[name="optTopping"]').forEach(cb => {
        cb.checked = toppingIds.includes(cb.value);
    });

    updateModalPrice();

    // 5. Đổi chữ nút xanh thành "Cập nhật"
    document.querySelector('#bottomSheet .confirm-btn').innerHTML = `Cập nhật món - <span id="bsTotalBtn">0 đ</span>`;

    // 6. Tạm ẩn giỏ hàng đi cho đỡ rối mắt
    closeCartModal();
}
