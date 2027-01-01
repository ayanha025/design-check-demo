// 앱을 시안과 다르게 바꾸는 방법들. 시안 화면(CART)은 cart.html 을 묶은 cart.js 에서 온다
(() => {
  const { HTML, SEARCH } = window.CART;
  const hide = (sel) => (d) => { d.querySelector(sel).style.visibility = 'hidden'; };
  // find: 봇이 찾아야 하는 속성(test.mjs) · fine: 봇이 알리지 않는 것
  const CHANGES = [
    { id: 'collect', group: '문구와 글자', name: '착불 배송비 줄 빼기', js: hide('.collect'), find: ['missing'] },
    { id: 'promo', group: '문구와 글자', name: '시안에 없는 문구 넣기', js: (d) => d.querySelector('#i1').insertAdjacentHTML('beforeend', '<span class="promo">오늘만 특가</span>'), find: ['extra'] },
    { id: 'title', group: '문구와 글자', name: '판매자 이름을 2px 작게', css: '.seller h2{font-size:12px}', find: ['fontSize'] },
    { id: 'info', group: '레이아웃', name: '상품 글자를 8px 오른쪽으로', css: '.photo{margin-right:20px}', find: ['x'] },
    { id: 'cta', group: '레이아웃', name: '구매 버튼을 8px 얇게', css: '.cta{height:36px;margin-top:8px}', find: ['height'] },
    { id: 'radius', group: '레이아웃', name: '구매 버튼을 각지게', css: '.cta{border-radius:0}', find: ['radius'] },
    { id: 'purple', group: '색과 아이콘', name: '구매 버튼을 보라색으로', css: '.cta{background:#7c3aed}', find: ['fill'] },
    { id: 'option', group: '색과 아이콘', name: '옵션 글자를 더 연하게', css: '.option{color:#a3a3a3}', find: ['color'] },
    { id: 'icon', group: '색과 아이콘', name: '홈 아이콘을 돋보기로', js: (d) => { d.querySelector('.lucide-house').outerHTML = SEARCH; }, find: ['iconShape'] },
    { id: 'data', group: '바꿔도 알리지 않는 것', name: '상품 가격 바꾸기', why: '가격은 상품마다 달라서 디자인 차이로 보지 않아요', js: (d) => { d.querySelectorAll('.each, .price').forEach((p) => { p.textContent = '219,000원'; }); }, fine: true },
    { id: 'shift', group: '바꿔도 알리지 않는 것', name: '상품을 2px 아래로', why: '4px 이하의 차이는 눈에 잘 띄지 않아 알리지 않아요', css: '.item{top:2px}', fine: true },
  ];
  window.SCREEN = {
    HTML, CHANGES, NAME: '장바구니', FIRST: ['icon', 'collect', 'title'],
    LAYER: { 'button.cta': '구매 버튼', 'span.photo': '상품 사진', 'div.pick': '옵션 상자', 'div.count': '수량 상자', 'div.go': '위쪽 버튼 상자' },
    ICONS: { 'icon/house': '홈 아이콘', 'icon/search': '돋보기 아이콘', 'icon/info': '안내 아이콘', 'icon/x': '삭제 아이콘', 'icon/minus': '빼기 아이콘', 'icon/plus': '더하기 아이콘', 'icon/check': '체크 아이콘', 'icon/chevron-left': '뒤로 아이콘', 'icon/triangle-up': '접기 아이콘', 'icon/triangle-down': '펼치기 아이콘' },
  };
})();
