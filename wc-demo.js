/* Chế độ demo cho bản tĩnh WooCommerce trên GitHub Pages.
 * GitHub Pages không chạy PHP nên giỏ hàng, thanh toán, tìm kiếm, sắp xếp, form... được giả lập ở trình duyệt:
 *  - Giỏ hàng và đơn hàng lưu trong localStorage của người xem (không gửi về cửa hàng, không thanh toán thật).
 *  - Dữ liệu sản phẩm/bài viết lấy từ wc-demo-data.json (tạo lúc xuất web).
 * Dùng chung cho mọi web WooCommerce, không sửa gì trong file HTML gốc ngoài việc gắn script này. */
(function () {
	'use strict';
	var BASE = (document.currentScript && document.currentScript.getAttribute('data-base')) || '';
	var EN = /^en/i.test(document.documentElement.lang || '');
	var T = EN ? {
		added: 'Added to cart', view: 'View cart', cart: 'Cart', checkout: 'Checkout', empty: 'Your cart is empty.',
		shop: 'Continue shopping', product: 'Product', price: 'Price', qty: 'Quantity', subtotal: 'Subtotal', total: 'Total',
		remove: 'Remove', toCheckout: 'Proceed to checkout', name: 'Full name', phone: 'Phone', email: 'Email', address: 'Address',
		note: 'Order notes (optional)', pay: 'Payment method', bacs: 'Direct bank transfer', cod: 'Cash on delivery',
		place: 'Place order', billing: 'Billing details', yourOrder: 'Your order', thanks: 'Thank you. Your order has been received.',
		orderNo: 'Order number', date: 'Date', back: 'Back to shop', demo: 'Demo version on GitHub Pages: no real payment, the order is only saved in this browser.',
		login: 'Sign-in is not available in the GitHub demo version.', comment: 'Comments cannot be sent in the GitHub demo version.',
		sent: 'Thank you for contacting us! (Demo version: the message was not actually sent.)',
		search: 'Search results for', none: 'No results found.', results: 'Showing all %d results', required: 'Please fill in the required fields.',
		inCart: 'in cart'
	} : {
		added: 'Đã thêm vào giỏ hàng', view: 'Xem giỏ hàng', cart: 'Giỏ hàng', checkout: 'Thanh toán', empty: 'Giỏ hàng của bạn đang trống.',
		shop: 'Tiếp tục mua sắm', product: 'Sản phẩm', price: 'Giá', qty: 'Số lượng', subtotal: 'Tạm tính', total: 'Tổng cộng',
		remove: 'Xoá', toCheckout: 'Tiến hành thanh toán', name: 'Họ và tên', phone: 'Số điện thoại', email: 'Email', address: 'Địa chỉ giao hàng',
		note: 'Ghi chú đơn hàng (không bắt buộc)', pay: 'Phương thức thanh toán', bacs: 'Chuyển khoản ngân hàng', cod: 'Trả tiền mặt khi nhận hàng',
		place: 'Đặt hàng', billing: 'Thông tin thanh toán', yourOrder: 'Đơn hàng của bạn', thanks: 'Cảm ơn bạn. Đơn hàng đã được ghi nhận.',
		orderNo: 'Mã đơn hàng', date: 'Ngày', back: 'Quay lại cửa hàng', demo: 'Bản demo trên GitHub Pages: không thanh toán thật, đơn hàng chỉ lưu trên trình duyệt này.',
		login: 'Bản demo trên GitHub không hỗ trợ đăng nhập.', comment: 'Bản demo trên GitHub không gửi được bình luận.',
		sent: 'Cảm ơn bạn đã liên hệ! (Bản demo: tin nhắn chưa được gửi đi thật.)',
		search: 'Kết quả tìm kiếm cho', none: 'Không tìm thấy kết quả phù hợp.', results: 'Hiển thị tất cả %d kết quả', required: 'Vui lòng điền đủ các ô bắt buộc.',
		inCart: 'trong giỏ'
	};

	/* ---------- Lưu trữ ---------- */
	function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
	function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
	var KEY = 'wcdemo_cart' + BASE.replace(/\W/g, '_'), OKEY = 'wcdemo_orders' + BASE.replace(/\W/g, '_');
	function cart() { return load(KEY, []); }
	function setCart(c) { save(KEY, c); badge(); }
	function count() { return cart().reduce(function (s, i) { return s + i.qty; }, 0); }

	/* ---------- Dữ liệu ---------- */
	var DATA = null, waiting = [];
	function data(cb) {
		if (DATA) return cb(DATA);
		waiting.push(cb);
		if (waiting.length > 1) return;
		fetchOrig(BASE + '/wc-demo-data.json').then(function (r) { return r.json(); }).then(function (d) {
			DATA = d;
			DATA.byId = {};
			d.products.forEach(function (p) { DATA.byId[p.id] = p; });
			waiting.splice(0).forEach(function (f) { f(DATA); });
		});
	}
	function money(n) {
		var c = (DATA && DATA.currency) || { prefix: '', suffix: '₫', sep: '.', dec: ',', minor: 0 };
		var v = (n / Math.pow(10, c.minor)).toFixed(c.minor).split('.');
		v[0] = v[0].replace(/\B(?=(\d{3})+(?!\d))/g, c.sep);
		return c.prefix + v.join(c.dec) + c.suffix;
	}
	function esc(s) { return String(s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
	function plain(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd'); }

	/* ---------- Giả lập API của WooCommerce (khối Đánh giá, khối nút Thêm vào giỏ...) ---------- */
	var fetchOrig = window.fetch.bind(window);
	window.fetch = function (input, init) {
		var url = typeof input === 'string' ? input : (input && input.url) || '';
		if (url.indexOf('/wp-json/wc/store') === -1 && url.indexOf('rest_route=%2Fwc%2Fstore') === -1) return fetchOrig(input, init);
		return new Promise(function (ok) {
			data(function (d) {
				var body, headers = { 'Content-Type': 'application/json' };
				if (/products\/reviews/.test(url)) {
					var q = new URL(url, location.href).searchParams, off = +q.get('offset') || 0, per = +q.get('per_page') || 10;
					body = d.reviews.slice(off, off + per);
					headers['X-WP-Total'] = String(d.reviews.length);
					headers['X-WP-TotalPages'] = String(Math.ceil(d.reviews.length / per) || 1);
				} else {
					body = JSON.parse(JSON.stringify(d.cart_empty || { items: [], items_count: 0 }));
					if (/\/batch/.test(url)) body = { responses: [{ status: 200, body: body }] };
				}
				ok(new Response(JSON.stringify(body), { status: 200, headers: headers }));
			});
		});
	};

	/* Các request ?wc-ajax=... (làm mới giỏ hàng mini...) cần PHP -> trả về file JSON rỗng */
	var xhrOpen = XMLHttpRequest.prototype.open;
	XMLHttpRequest.prototype.open = function (m, url) {
		var a = [].slice.call(arguments);
		if (typeof url === 'string' && url.indexOf('wc-ajax=') > -1) { a[0] = 'GET'; a[1] = BASE + '/wc-demo-fragments.json'; }
		return xhrOpen.apply(this, a);
	};

	/* ---------- Thông báo nhỏ ---------- */
	var css = document.createElement('style');
	css.textContent = [
		'.wcd-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(20px);opacity:0;z-index:99999;background:#222;color:#fff;padding:12px 18px;border-radius:10px;font-size:15px;box-shadow:0 6px 24px rgba(0,0,0,.25);transition:.25s;max-width:calc(100% - 32px);display:flex;gap:14px;align-items:center}',
		'.wcd-toast.on{opacity:1;transform:translateX(-50%)}.wcd-toast a{color:#fff;text-decoration:underline;font-weight:700;white-space:nowrap}',
		'.wcd-count{display:inline-block;min-width:20px;height:20px;line-height:20px;margin-left:6px;padding:0 6px;border-radius:10px;background:var(--ast-global-color-0,#7a4e2d);color:#fff;font-size:12px;text-align:center;font-weight:700}',
		'.wcd-wrap{margin:10px 0 40px}.wcd-note{background:#fff8e6;border:1px solid #f0d58c;border-radius:8px;padding:10px 14px;font-size:14px;margin-bottom:20px}',
		'.wcd-table{width:100%;border-collapse:collapse;margin-bottom:24px}.wcd-table th,.wcd-table td{padding:12px 8px;border-bottom:1px solid #e5e5e5;text-align:left;vertical-align:middle}',
		'.wcd-table img{width:64px;height:64px;object-fit:cover;border-radius:6px}.wcd-pname{display:flex;gap:12px;align-items:center}',
		'.wcd-qty{display:inline-flex;border:1px solid #ccc;border-radius:6px;overflow:hidden}.wcd-qty button{border:0;background:#f3f3f3;color:#333;width:32px;padding:0;cursor:pointer}.wcd-qty span{min-width:36px;text-align:center;line-height:34px}',
		'.wcd-rm{background:none!important;border:0!important;color:#b00!important;cursor:pointer;padding:0!important;text-decoration:underline}',
		'.wcd-sum{max-width:420px;margin-left:auto}.wcd-sum div{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #e5e5e5}.wcd-sum .big{font-size:1.2em;font-weight:700}',
		'.wcd-btn{display:inline-block;margin-top:16px;cursor:pointer;text-align:center}.wcd-sum .wcd-btn{width:100%}',
		'.wcd-co{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:32px}.wcd-co label{display:block;margin-bottom:14px;font-weight:600}',
		'.wcd-co input,.wcd-co textarea{display:block;width:100%;margin-top:6px;font-weight:400}.wcd-co .opt{display:flex;gap:8px;align-items:center;font-weight:400;margin:8px 0}.wcd-co .opt input{width:auto;margin:0}',
		'.wcd-box{border:1px solid #e5e5e5;border-radius:10px;padding:20px}.wcd-box h3{margin-top:0}',
		'.wcd-results{list-style:none;margin:0;padding:0}.wcd-results li{display:flex;gap:16px;padding:16px 0;border-bottom:1px solid #eee}.wcd-results img{width:90px;height:90px;object-fit:cover;border-radius:8px;flex:none}.wcd-results h3{margin:0 0 6px;font-size:1.1em}',
		'@media(max-width:768px){.wcd-co{grid-template-columns:1fr}.wcd-table thead{display:none}.wcd-table tr{display:grid;grid-template-columns:1fr auto;gap:6px;padding:12px 0;border-bottom:1px solid #e5e5e5}.wcd-table td{border:0;padding:2px 0}.wcd-table td.c-name{grid-column:1/-1}}'
	].join('');
	document.head.appendChild(css);

	var toastEl, toastTimer;
	function toast(msg, link) {
		if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'wcd-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
		toastEl.innerHTML = '<span>' + esc(msg) + '</span>' + (link ? '<a href="' + BASE + '/cart/">' + esc(T.view) + '</a>' : '');
		toastEl.classList.add('on');
		clearTimeout(toastTimer);
		toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 3200);
	}

	/* ---------- Số lượng trên menu Giỏ hàng ---------- */
	function badge() {
		var n = count();
		document.querySelectorAll('a[href$="/cart/"]').forEach(function (a) {
			if (a.closest('.wcd-wrap,.wcd-toast')) return;
			var b = a.querySelector('.wcd-count');
			if (!b) { b = document.createElement('span'); b.className = 'wcd-count'; (a.querySelector('.menu-text') || a).appendChild(b); }
			b.textContent = n;
			b.style.display = n ? '' : 'none';
		});
	}

	/* ---------- Thêm vào giỏ ---------- */
	function add(id, qty) {
		data(function (d) {
			var p = d.byId[id];
			if (!p) return;
			var c = cart(), it = c.filter(function (i) { return i.id === p.id; })[0];
			if (it) it.qty += qty; else c.push({ id: p.id, qty: qty });
			setCart(c);
			toast(T.added + ': ' + p.name, true);
		});
	}
	document.addEventListener('click', function (e) {
		var b = e.target.closest('[data-product_id].add_to_cart_button, [data-product_id].ajax_add_to_cart');
		if (!b || /product_type_(variable|grouped|external)/.test(b.className)) return;
		e.preventDefault();
		e.stopImmediatePropagation();
		add(+b.getAttribute('data-product_id'), +b.getAttribute('data-quantity') || 1);
	}, true);

	/* ---------- Gửi form: thêm vào giỏ (trang sản phẩm), đăng nhập, bình luận, liên hệ, tìm kiếm ---------- */
	document.addEventListener('submit', function (e) {
		var f = e.target;
		if (f.matches('form.cart')) {
			var btn = f.querySelector('[name="add-to-cart"]');
			if (!btn) return;
			e.preventDefault(); e.stopImmediatePropagation();
			var q = f.querySelector('input.qty');
			add(+btn.value, Math.max(1, +(q && q.value) || 1));
		} else if (f.matches('.woocommerce-form-login, .woocommerce-form-register, .lost_reset_password, #loginform')) {
			e.preventDefault(); e.stopImmediatePropagation(); toast(T.login);
		} else if (f.matches('#commentform, .comment-form')) {
			e.preventDefault(); e.stopImmediatePropagation(); toast(T.comment);
		} else if (f.matches('.wpforms-form, .wpcf7-form, form[data-formid]')) {
			e.preventDefault(); e.stopImmediatePropagation();
			if (!f.checkValidity()) { f.reportValidity(); return; }
			var msg = document.createElement('div');
			msg.className = 'wpforms-confirmation-container-full wcd-note';
			msg.textContent = T.sent;
			f.replaceWith(msg);
		}
	}, true);

	/* ---------- Trang Giỏ hàng ---------- */
	function pageBox() {
		return document.querySelector('.wp-block-woocommerce-cart, .wp-block-woocommerce-checkout, .entry-content .woocommerce') ||
			document.querySelector('.entry-content');
	}
	function setTitle(t) {
		var h = document.querySelector('.entry-title');
		if (h) h.textContent = t;
		document.title = t + (document.title.indexOf(' - ') > -1 ? document.title.slice(document.title.indexOf(' - ')) : '');
	}
	function rows(d) {
		return cart().filter(function (i) { return d.byId[i.id]; }).map(function (i) { var p = d.byId[i.id]; return { p: p, qty: i.qty, line: p.price * i.qty }; });
	}
	function renderCart() {
		data(function (d) {
			var box = pageBox(); if (!box) return;
			var r = rows(d), sum = r.reduce(function (s, x) { return s + x.line; }, 0);
			var html = '<div class="wcd-wrap"><p class="wcd-note">' + esc(T.demo) + '</p>';
			if (!r.length) {
				html += '<p>' + esc(T.empty) + '</p><a class="button wcd-btn" href="' + BASE + '/shop/">' + esc(T.shop) + '</a>';
			} else {
				html += '<table class="wcd-table"><thead><tr><th>' + T.product + '</th><th>' + T.price + '</th><th>' + T.qty + '</th><th>' + T.subtotal + '</th><th></th></tr></thead><tbody>';
				r.forEach(function (x) {
					html += '<tr><td class="c-name"><a class="wcd-pname" href="' + x.p.link + '"><img src="' + x.p.thumb + '" alt="">' + esc(x.p.name) + '</a></td>' +
						'<td>' + money(x.p.price) + '</td><td><span class="wcd-qty"><button type="button" data-q="-1" data-id="' + x.p.id + '" aria-label="-">−</button><span>' + x.qty +
						'</span><button type="button" data-q="1" data-id="' + x.p.id + '" aria-label="+">+</button></span></td><td><strong>' + money(x.line) + '</strong></td>' +
						'<td><button type="button" class="wcd-rm" data-rm="' + x.p.id + '">' + T.remove + '</button></td></tr>';
				});
				html += '</tbody></table><div class="wcd-sum"><div><span>' + T.subtotal + '</span><span>' + money(sum) + '</span></div><div class="big"><span>' + T.total +
					'</span><span>' + money(sum) + '</span></div><a class="button wcd-btn" href="' + BASE + '/checkout/">' + T.toCheckout + '</a></div>';
			}
			box.innerHTML = html + '</div>';
			box.classList.remove('is-loading');
		});
	}
	document.addEventListener('click', function (e) {
		var q = e.target.closest('.wcd-qty button'), rm = e.target.closest('[data-rm]');
		if (!q && !rm) return;
		var id = +(q ? q.getAttribute('data-id') : rm.getAttribute('data-rm')), c = cart();
		c = c.map(function (i) { if (i.id === id) i.qty += q ? +q.getAttribute('data-q') : -i.qty; return i; }).filter(function (i) { return i.qty > 0; });
		setCart(c);
		renderCart();
	});

	/* ---------- Trang Thanh toán ---------- */
	function renderCheckout() {
		setTitle(T.checkout);
		data(function (d) {
			var box = pageBox(); if (!box) return;
			box.classList.remove('is-loading');
			var r = rows(d), sum = r.reduce(function (s, x) { return s + x.line; }, 0);
			if (!r.length) { renderCart(); return; }
			var pays = (d.payments && d.payments.length ? d.payments : ['cod']).filter(function (p) { return T[p]; });
			var html = '<div class="wcd-wrap"><p class="wcd-note">' + esc(T.demo) + '</p><form class="wcd-co" novalidate><div><h3>' + T.billing + '</h3>' +
				'<label>' + T.name + ' *<input name="name" required autocomplete="name"></label>' +
				'<label>' + T.phone + ' *<input name="phone" type="tel" required autocomplete="tel" pattern="\\+?\\d[\\d ]{7,}"></label>' +
				'<label>' + T.email + '<input name="email" type="email" autocomplete="email"></label>' +
				'<label>' + T.address + ' *<input name="address" required autocomplete="street-address"></label>' +
				'<label>' + T.note + '<textarea name="note" rows="3"></textarea></label></div><div class="wcd-box"><h3>' + T.yourOrder + '</h3><div class="wcd-sum" style="max-width:none">';
			r.forEach(function (x) { html += '<div><span>' + esc(x.p.name) + ' × ' + x.qty + '</span><span>' + money(x.line) + '</span></div>'; });
			html += '<div class="big"><span>' + T.total + '</span><span>' + money(sum) + '</span></div></div><p style="margin:18px 0 6px;font-weight:600">' + T.pay + '</p>';
			pays.forEach(function (p, i) { html += '<label class="opt"><input type="radio" name="pay" value="' + p + '"' + (i ? '' : ' checked') + '> ' + T[p] + '</label>'; });
			html += '<button type="submit" class="button wcd-btn" style="width:100%">' + T.place + '</button></div></form></div>';
			box.innerHTML = html;
			box.querySelector('form').addEventListener('submit', function (e) {
				e.preventDefault();
				var f = e.target;
				if (!f.checkValidity()) { toast(T.required); f.reportValidity(); return; }
				var o = { no: 'DEMO-' + Date.now().toString().slice(-6), date: new Date().toLocaleDateString(EN ? 'en-GB' : 'vi-VN'), total: sum, pay: f.pay.value,
					items: r.map(function (x) { return { name: x.p.name, qty: x.qty, line: x.line }; }) };
				var all = load(OKEY, []); all.unshift(o); save(OKEY, all);
				setCart([]);
				var h = '<div class="wcd-wrap"><p class="wcd-note">' + esc(T.demo) + '</p><h2>' + T.thanks + '</h2><div class="wcd-box wcd-sum" style="max-width:520px;margin:0">' +
					'<div><span>' + T.orderNo + '</span><strong>' + o.no + '</strong></div><div><span>' + T.date + '</span><span>' + o.date + '</span></div>';
				o.items.forEach(function (x) { h += '<div><span>' + esc(x.name) + ' × ' + x.qty + '</span><span>' + money(x.line) + '</span></div>'; });
				h += '<div class="big"><span>' + T.total + '</span><span>' + money(o.total) + '</span></div><div><span>' + T.pay + '</span><span>' + T[o.pay] + '</span></div></div>' +
					'<a class="button wcd-btn" href="' + BASE + '/shop/">' + T.back + '</a></div>';
				box.innerHTML = h;
				window.scrollTo(0, 0);
			});
		});
	}

	/* ---------- Tìm kiếm (?s=...) ---------- */
	function renderSearch(q) {
		data(function (d) {
			var main = document.querySelector('#primary, main, #main'); if (!main) return;
			var words = plain(q).split(/\s+/).filter(Boolean);
			var items = d.products.map(function (p) { return { t: p.name, l: p.link, i: p.thumb, x: money(p.price), s: plain(p.name + ' ' + p.short) }; })
				.concat(d.posts.map(function (p) { return { t: p.title, l: p.link, i: p.thumb, x: p.excerpt, s: plain(p.title + ' ' + p.excerpt) }; }))
				.filter(function (it) { return words.every(function (w) { return it.s.indexOf(w) > -1; }); })
				.map(function (it, i) { it.k = (words.every(function (w) { return plain(it.t).indexOf(w) > -1; }) ? 0 : 1000) + i; return it; })
				.sort(function (a, b) { return a.k - b.k; });   // khớp ở tên lên trước
			var html = '<div class="wcd-wrap ast-container" style="display:block"><h1>' + T.search + ': “' + esc(q) + '”</h1>';
			html += items.length ? '<ul class="wcd-results">' + items.map(function (it) {
				return '<li>' + (it.i ? '<a href="' + it.l + '"><img src="' + it.i + '" alt=""></a>' : '') + '<div><h3><a href="' + it.l + '">' + esc(it.t) + '</a></h3><div>' + esc(it.x) + '</div></div></li>';
			}).join('') + '</ul>' : '<p>' + T.none + '</p>';
			main.innerHTML = html + '</div>';
			setTitle(T.search + ' ' + q);
			document.querySelectorAll('input[name="s"]').forEach(function (i) { i.value = q; });
		});
	}

	/* ---------- Sắp xếp sản phẩm (ô "Sắp xếp theo...") ---------- */
	document.addEventListener('change', function (e) {
		var sel = e.target.closest('form.woocommerce-ordering select.orderby');
		if (!sel) return;
		e.stopImmediatePropagation();
		sortProducts(sel.value);
	}, true);
	function sortProducts(by) {
		data(function (d) {
			var ul = document.querySelector('ul.products'); if (!ul || !ul.children.length) return;
			var m = location.pathname.match(/product-category\/([^/]+)/), list = d.products.slice();
			if (m) list = list.filter(function (p) { return p.cats.indexOf(decodeURIComponent(m[1])) > -1; });
			var f = {
				price: function (a, b) { return a.price - b.price; }, 'price-desc': function (a, b) { return b.price - a.price; },
				date: function (a, b) { return b.id - a.id; }, rating: function (a, b) { return b.rating - a.rating; },
				popularity: function (a, b) { return b.reviews - a.reviews; }
			}[by];
			if (f) list.sort(f);
			var tpl = ul.children[0];
			ul.innerHTML = '';
			list.forEach(function (p, i) { ul.appendChild(card(tpl, p, i)); });
			document.querySelectorAll('.woocommerce-pagination').forEach(function (n) { n.remove(); });
			var rc = document.querySelector('.woocommerce-result-count'); if (rc) rc.textContent = T.results.replace('%d', list.length);
			badge();
		});
	}
	function card(tpl, p, i) {
		var li = tpl.cloneNode(true), old = tpl.querySelector('a[href*="/product/"]');
		var oldHref = old && old.getAttribute('href');
		li.className = li.className.replace(/\bpost-\d+/, 'post-' + p.id).replace(/\b(first|last)\b/g, '') + (i % 4 === 0 ? ' first' : i % 4 === 3 ? ' last' : '');
		li.querySelectorAll('a').forEach(function (a) { if (a.getAttribute('href') === oldHref) a.setAttribute('href', p.link); });
		li.querySelectorAll('img').forEach(function (im) { im.src = p.thumb; im.removeAttribute('srcset'); im.alt = p.name; });
		li.querySelectorAll('.woocommerce-loop-product__title, .ast-loop-product__link h2').forEach(function (h) { h.textContent = p.name; });
		li.querySelectorAll('.price').forEach(function (pr) { pr.innerHTML = p.price_html; });
		li.querySelectorAll('[data-product_id]').forEach(function (b) {
			b.setAttribute('data-product_id', p.id);
			b.setAttribute('href', '?add-to-cart=' + p.id);
			b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/“.*”|&ldquo;.*&rdquo;|".*"/, '“' + p.name + '”'));
		});
		li.querySelectorAll('.onsale, .ast-onsale-card').forEach(function (s) { s.style.display = p.on_sale ? '' : 'none'; });
		li.querySelectorAll('.ast-woo-product-category').forEach(function (c) { c.textContent = p.cat_names; });
		return li;
	}

	/* ---------- Khởi động theo từng trang ---------- */
	function start() {
		badge();
		var path = location.pathname.replace(BASE, '').replace(/^\/(en\/)?/, '/');
		var s = new URLSearchParams(location.search).get('s');
		if (s) renderSearch(s);
		else if (/^\/cart\/?$/.test(path)) { setTitle(T.cart); renderCart(); }
		else if (/^\/checkout\/?$/.test(path)) renderCheckout();
		window.addEventListener('storage', badge);
	}
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
