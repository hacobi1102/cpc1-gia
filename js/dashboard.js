/**
 * Dashboard Thông tin thầu - JS Logic
 * HAI CHẾ ĐỘ:
 *  - Browse mode (keyword rỗng): mỗi tab có state riêng, filter 30 ngày
 *  - Search mode (có keyword): tìm song song cả 4 tab, gộp kết quả + badge loại
 */

const API = {
    RESULT: '/o/egp-portal-contractor-selection-v2/services/expose/contractor-input-result/get?token=dummy',
    SEARCH:        '/o/egp-portal-contractor-selection-v2/services/smart/search?token=dummy',
    KHLCNT_DETAIL: '/o/egp-portal-contractor-selection-v2/services/expose/lcnt/bid-po-bidp-plan-project-view/get-by-id?token=dummy',
};

const MEDICINE_CATS = [
    { value: 'all',  label: '🏥 Tất cả Thuốc & VTYT' },
    { value: '0',    label: '💊 Thuốc Generic'         },
    { value: '1',    label: '💊 Thuốc Biệt dược gốc'  },
    { value: '2',    label: '🌿 Thuốc Dược liệu'      },
    { value: '4',    label: '🌿 Dược liệu'             },
    { value: '5',    label: '🌿 Vị thuốc cổ truyền'   },
    { value: 'tbyt', label: '🔬 TB, VT y tế'           },
];

const MSC_BASE = 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection';

const STATUS_MAP = {
    '':         { label: 'Đang mở thầu',             cls: 'open'       },
    'DXT':      { label: 'Đang xét thầu',             cls: 'evaluating' },
    'CNTTT':    { label: 'Có nhà thầu trúng thầu',   cls: 'awarded'    },
    'KCNTTT':   { label: 'Không có NTTT',             cls: 'default'    },
    'DHT':      { label: 'Đã huỷ thầu',              cls: 'cancelled'  },
    'DHTBMT':   { label: 'Đã hủy TBMT',              cls: 'cancelled'  },
    'DHKQLCNT': { label: 'Đã huỷ KQLCNT',            cls: 'cancelled'  },
};

const INVEST_FIELD_MAP = {
    'HH': 'Hàng hóa', 'XL': 'Xây lắp', 'TV': 'Tư vấn', 'PTV': 'Phi tư vấn'
};

const TAB_BADGE = {
    tbmt:   { label: '📢 TBMT',   cls: 'tbmt'   },
    khlcnt: { label: '📋 KHLCNT', cls: 'khlcnt' },
    kqlcnt: { label: '🏆 KQLCNT', cls: 'kqlcnt' },
    cgtt:   { label: '⚡ CGTT',   cls: 'cgtt'   },
};

let state = {
    mode: 'browse',
    tab: 'cgtt',
    page: 0,
    pageSize: 20,
    totalElements: 0,
    results: [],
    selectedItem: null,
};

const tabStates = {
    tbmt:   { medicinesCat: 'all', statusFilter: '', page: 0 },
    khlcnt: { medicinesCat: 'all', statusFilter: '', page: 0 },
    kqlcnt: { medicinesCat: 'all', statusFilter: '', page: 0 },
    cgtt:   { medicinesCat: 'all', statusFilter: '', page: 0 },
};

const $ = id => document.getElementById(id);

document.addEventListener('DOMContentLoaded', () => {
    initMedicineCats();
    initTabs();
    initFilters();
    initFlatpickr();
    const params = share.initial;
    if (Object.hasOwn(tabStates, params.get('tab'))) state.tab = params.get('tab');
    document.querySelectorAll('.dtab').forEach(b => b.classList.toggle('dtab--active', b.dataset.tab === state.tab));
    restoreTabFilters(state.tab);
    share.restore(dashboardFields);
    state.page = share.page;
    state.pageSize = Number($('d-pagesize').value);
    const keyword = params.get('q') || (!params.has('size') && selectedCode) || '';
    $('d-keyword').value = keyword;
    if (keyword) doGlobalSearch(keyword);
    else doBrowse();
});

// Flatpickr instances (to allow programmatic clear)
let fpFrom = null, fpTo = null;

function initFlatpickr() {
    if (typeof flatpickr === 'undefined') return;
    const vnLocale = {
        firstDayOfWeek: 1,
        weekdays: {
            shorthand: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'],
            longhand: ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy']
        },
        months: {
            shorthand: ['Th.1','Th.2','Th.3','Th.4','Th.5','Th.6','Th.7','Th.8','Th.9','Th.10','Th.11','Th.12'],
            longhand: ['Tháng 1','Tháng 2','Tháng 3','Tháng 4','Tháng 5','Tháng 6','Tháng 7','Tháng 8','Tháng 9','Tháng 10','Tháng 11','Tháng 12']
        },
        rangeSeparator: ' đến ',
        scrollTitle: 'Cuộn để thay đổi',
        toggleTitle: 'Nhấn để chuyển đổi'
    };
    const commonOpts = { dateFormat: 'd/m/Y', allowInput: true, locale: vnLocale, showMonths: 1 };
    fpFrom = flatpickr($('d-date-from'), commonOpts);
    fpTo   = flatpickr($('d-date-to'),   commonOpts);
}

function initMedicineCats() {
    const sel = $('d-medicine-cat');
    if (!sel) return;
    MEDICINE_CATS.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat.value;
        opt.textContent = cat.label;
        sel.appendChild(opt);
    });
}

function initTabs() {
    document.querySelectorAll('.dtab').forEach(btn => {
        btn.addEventListener('click', () => {
            if (state.mode === 'search') exitSearchMode();
            document.querySelectorAll('.dtab').forEach(b => b.classList.remove('dtab--active'));
            btn.classList.add('dtab--active');
            state.tab = btn.dataset.tab;
            state.page = 0;
            state.selectedItem = null;
            hideDetail();
            restoreTabFilters(state.tab);
            doBrowse();
        });
    });
}

function saveTabFilters(tab) {
    tabStates[tab].medicinesCat = $('d-medicine-cat').value;
    tabStates[tab].statusFilter = $('d-status').value;
    tabStates[tab].page = state.page;
}

function restoreTabFilters(tab) {
    const ts = tabStates[tab];
    const hideMedicineCat = (tab === 'cgtt' || tab === 'khlcnt');
    const medEl = $('d-medicine-cat');
    medEl.style.display = hideMedicineCat ? 'none' : '';
    if (!hideMedicineCat) medEl.value = ts.medicinesCat;
    $('d-status').value = ts.statusFilter;
    state.page = ts.page;
}

function initFilters() {
    $('d-btn-search').addEventListener('click', () => {
        const kw = $('d-keyword').value.trim();
        if (kw) { state.page = 0; doGlobalSearch(kw); }
        else { exitSearchMode(); state.page = 0; doBrowse(); }
    });
    $('d-keyword').addEventListener('keydown', e => { if (e.key === 'Enter') $('d-btn-search').click(); });
    $('d-btn-clear').addEventListener('click', () => {
        $('d-keyword').value = '';
        if (fpFrom) fpFrom.clear(); else $('d-date-from').value = '';
        if (fpTo)   fpTo.clear();   else $('d-date-to').value = '';
        exitSearchMode();
        state.page = 0;
        doBrowse();
    });
    $('d-search-apply').addEventListener('click', () => {
        const kw = $('d-keyword').value.trim();
        if (kw) { state.page = 0; doGlobalSearch(kw); }
    });
    $('d-pagesize').addEventListener('change', () => {
        state.pageSize = parseInt($('d-pagesize').value);
        state.page = 0;
        if (state.mode === 'search') doGlobalSearch($('d-keyword').value.trim());
        else doBrowse();
    });
    $('d-medicine-cat').addEventListener('change', () => { if (state.mode === 'browse') { state.page = 0; doBrowse(); } });
    $('d-status').addEventListener('change', () => { if (state.mode === 'browse') { state.page = 0; doBrowse(); } });
    $('d-detail-close').addEventListener('click', () => { hideDetail(); share.save(currentLink); });
}

function enterSearchMode(keyword) {
    state.mode = 'search';
    // Clear detail panel cũ
    hideDetail();
    state.selectedItem = null;
    const banner = $('d-search-banner');
    if (banner) { banner.textContent = '🔍 Tìm kiếm: "' + keyword + '" — trên tất cả TBMT · KHLCNT · KQLCNT · CGTT'; banner.classList.remove('hidden'); }
    $('d-btn-clear').classList.remove('hidden');
    $('d-filter-dropdowns').classList.add('hidden');
    $('d-search-filters').classList.remove('hidden');
    const tabs = document.querySelector('.dtabs');
    if (tabs) tabs.classList.add('dtabs--search');
}

function exitSearchMode() {
    state.mode = 'browse';
    const banner = $('d-search-banner');
    if (banner) banner.classList.add('hidden');
    $('d-search-filters').classList.add('hidden');
    $('d-btn-clear').classList.add('hidden');
    $('d-filter-dropdowns').classList.remove('hidden');
    const tabs = document.querySelector('.dtabs');
    if (tabs) tabs.classList.remove('dtabs--search');
    restoreTabFilters(state.tab);
}

function parseFpDate(val) {
    // flatpickr gives 'dd/mm/yyyy', API needs 'yyyy-mm-dd'
    if (!val) return '';
    const parts = val.split('/');
    if (parts.length !== 3) return '';
    return parts[2] + '-' + parts[1] + '-' + parts[0];
}

function getSearchFilters() {
    const filters = [
        { fieldName: 'type', searchType: 'in', fieldValues: ['es-notify-contractor','es-plan-project-p'] },
        { fieldName: 'investField', searchType: 'in', fieldValues: ['HH'] },
    ];
    const dateFrom = parseFpDate($('d-date-from').value);
    const dateTo   = parseFpDate($('d-date-to').value);
    if (dateFrom || dateTo) {
        filters.push({
            fieldName: 'publicDate', searchType: 'range',
            from: dateFrom ? dateFrom + 'T00:00:00' : null,
            to:   dateTo   ? dateTo   + 'T23:59:59' : null,
        });
    }
    return filters;
}

const dashboardFields = {cat:'d-medicine-cat', status:'d-status', size:'d-pagesize',
    from:'d-date-from', to:'d-date-to'};
let selectedCode = share.initial.get('notifyNo') || share.initial.get('planNo');
let listVersion = 0, detailVersion = 0, currentLink;
const browseRange = ['since','until'].map(key => share.initial.get(key));
function startList(keyword) {
    const version = ++listVersion;
    $('share-link').disabled = true;
    hideDetail();
    const fields = share.read(dashboardFields);
    const [since,until] = getLast30Days();
    currentLink = {tab:state.tab, page:state.page+1, size:state.pageSize,
        ...(keyword ? {q:keyword,from:fields.from,to:fields.to} :
            {cat:fields.cat,status:fields.status,since,until})};
    const code = selectedCode;
    selectedCode = null;
    return {version,code};
}

function finishList(code) {
    const index = code ? state.results.findIndex(i => (i.notifyNo || i.planNo) === code) : -1;
    if (index >= 0) selectItem(index, true);
    else if (code) {
        share.save({...currentLink, [share.initial.has('planNo') ? 'planNo' : 'notifyNo']:code}, true);
        $('d-detail-title').textContent = code;
        $('d-detail-body').textContent = 'Đang tìm lại gói thầu theo mã…';
        showDetail();
        resolveCode(code, ++detailVersion);
    } else share.save(currentLink, listVersion === 1);
}

async function resolveCode(code, version) {
    try {
        const result = await postJSON(API.SEARCH, [{pageNumber:0,pageSize:20,query:[{
            index:'es-contractor-selection',keyWord:code,matchType:'all-1',
            matchFields:['notifyNo','planNo'],filters:[]}]}]);
        if (version !== detailVersion) return;
        const item = result.page.content.find(i => i.notifyNo === code ||
            (i.type === 'es-plan-project-p' && i.planNo === code));
        if (!item) throw new Error();
        if (guessTabKey(item) === 'khlcnt') loadKhlcntDetail(item, version);
        else showTbmtDetail(item, version);
    } catch {
        if (version === detailVersion) $('d-detail-body').textContent = 'Không tìm thấy gói thầu theo mã đã chia sẻ.';
    }
}

async function doGlobalSearch(keyword) {
    const {version,code} = startList(keyword);
    enterSearchMode(keyword);
    showLoading(true);
    hideEmpty();
    try {
        const filters = getSearchFilters();
        const sortHint = filters._sort || null;
        if (sortHint) delete filters._sort;
        const query = {
            index: 'es-contractor-selection',
            keyWord: keyword,
            matchType: 'all-1',
            matchFields: ['notifyNo', 'planNo', 'bidName'],
            filters: filters,
        };
        if (sortHint) query.sort = sortHint;
        const payload = [{ pageSize: state.pageSize, pageNumber: state.page, query: [query] }];
        const data = await postJSON(API.SEARCH, payload);
        if (version !== listVersion) return;
        if (data && data.page) {
            state.results = (data.page.content || []).map(item => ({ ...item, _tabKey: guessTabKey(item) }));
            state.totalElements = data.page.totalElements || 0;
            renderResults();
            renderPagination();
            renderStats();
            finishList(code);
        } else {
            state.results = [];
            state.totalElements = 0;
            showEmpty('Không tìm thấy kết quả.');
        }
    } catch (e) {
        if (version !== listVersion) return;
        state.results = [];
        state.totalElements = 0;
        renderResults();
        renderPagination();
        renderStats();
        showEmpty('Không tải được kết quả. Vui lòng thử lại.');
    }
    showLoading(false);
}

function guessTabKey(item) {
    if (item.type === 'es-plan-project-p') return 'khlcnt';
    if (item.bidForm === 'CGTTRG' || item.bidForm === 'CGTT') return 'cgtt';
    if (item.statusForNotify === 'CNTTT') return 'kqlcnt';
    return 'tbmt';
}

async function doBrowse() {
    const {version,code} = startList();
    const tab = state.tab;
    const cat = $('d-medicine-cat').value;
    const statusFilter = $('d-status').value;
    saveTabFilters(tab);
    showLoading(true);
    hideEmpty();
    const { filters, sort } = getBrowseFilters(tab, cat, statusFilter);
    const matchFields = tab === 'khlcnt' ? ['planNo', 'bidName'] : ['notifyNo', 'bidName'];
    // CGTT + KHLCNT: không có isMedicine field → lọc bằng keyword 'thuốc'
    const browseKeyword = (tab === 'cgtt' || tab === 'khlcnt') ? 'thuốc' : '';
    try {
        const query = { index: 'es-contractor-selection', keyWord: browseKeyword, matchType: 'all-1', matchFields: matchFields, filters: filters };
        if (sort) query.sort = sort;
        const payload = [{ pageSize: state.pageSize, pageNumber: state.page, query: [query] }];
        const data = await postJSON(API.SEARCH, payload);
        if (version !== listVersion) return;
        if (data && data.page) {
            state.results = (data.page.content || []).map(item => ({ ...item, _tabKey: tab }));
            state.totalElements = data.page.totalElements || 0;
            renderResults();
            renderPagination();
            renderStats();
            finishList(code);
        } else {
            state.results = [];
            state.totalElements = 0;
            renderResults();
        }
    } catch (e) {
        if (version !== listVersion) return;
        state.results = [];
        state.totalElements = 0;
        renderResults();
        renderPagination();
        renderStats();
        showEmpty('Không tải được kết quả. Vui lòng thử lại.');
    }
    showLoading(false);
}

function getBrowseFilters(tab, cat, statusFilter) {
    const filters = [];
    if (tab === 'tbmt') {
        filters.push({ fieldName: 'type', searchType: 'in', fieldValues: ['es-notify-contractor'] });
        filters.push({ fieldName: 'caseKHKQ', searchType: 'not_in', fieldValues: ['1'] });
        if (statusFilter) filters.push({ fieldName: 'statusForNotify', searchType: 'in', fieldValues: [statusFilter] });
    } else if (tab === 'khlcnt') {
        filters.push({ fieldName: 'type', searchType: 'in', fieldValues: ['es-plan-project-p'] });
        filters.push({ fieldName: 'investField', searchType: 'in', fieldValues: ['HH'] });
        filters.push({ fieldName: 'haveBidNotNotify', searchType: 'in', fieldValues: ['1'] });
        const [df, dt] = getLast30Days();
        filters.push({ fieldName: 'publicDate', searchType: 'range', from: df, to: dt });
        return { filters, sort: { fieldName: 'publicDate', sortType: 'desc' } };
    } else if (tab === 'kqlcnt') {
        filters.push({ fieldName: 'type', searchType: 'in', fieldValues: ['es-notify-contractor'] });
        filters.push({ fieldName: 'statusForNotify', searchType: 'in', fieldValues: ['CNTTT'] });
    } else if (tab === 'cgtt') {
        filters.push({ fieldName: 'type', searchType: 'in', fieldValues: ['es-notify-contractor'] });
        filters.push({ fieldName: 'bidForm', searchType: 'in', fieldValues: ['CGTTRG'] });
        if (statusFilter) filters.push({ fieldName: 'statusForNotify', searchType: 'in', fieldValues: [statusFilter] });
        filters.push({ fieldName: 'investField', searchType: 'in', fieldValues: ['HH'] });
        const [df, dt] = getLast30Days();
        filters.push({ fieldName: 'publicDate', searchType: 'range', from: df, to: dt });
        return { filters, sort: null };
    }
    // tbmt & kqlcnt: dùng publicDate + from/to (originalPublicDate+fieldValues bị API bỏ qua)
    const [dateFrom, dateTo] = getLast30Days();
    filters.push({ fieldName: 'publicDate', searchType: 'range', from: dateFrom, to: dateTo });
    if (cat === 'tbyt') {
        filters.push({ fieldName: 'investField', searchType: 'in', fieldValues: ['HH'] });
        filters.push({ fieldName: 'isMedicine', searchType: 'not_in', fieldValues: ['1'] });
    } else if (cat === 'all') {
        filters.push({ fieldName: 'isMedicine', searchType: 'in', fieldValues: ['1'] });
    } else {
        filters.push({ fieldName: 'isMedicine', searchType: 'in', fieldValues: ['1'] });
        filters.push({ fieldName: 'medicines', searchType: 'in', fieldValues: [cat] });
    }
    return { filters, sort: null };
}

function getLast30Days() {
    if (browseRange.every(v => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(v))) return browseRange;
    const now = new Date();
    const from = new Date(now);
    from.setDate(from.getDate() - 30);
    const pad = n => String(n).padStart(2, '0');
    const fmt = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T00:00:00`;
    const fmtEnd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T23:59:59`;
    return [fmt(from), fmtEnd(now)];
}

function renderResults() {
    const container = $('d-list-scroll');
    container.querySelectorAll('.dcard').forEach(c => c.remove());
    if (state.results.length === 0) { showEmpty('Không có kết quả phù hợp.'); return; }
    hideEmpty();
    const frag = document.createDocumentFragment();
    state.results.forEach((item, i) => {
        const div = document.createElement('div');
        div.innerHTML = renderCard(item, i);
        const card = div.firstElementChild;
        card.addEventListener('click', e => { if (!e.target.closest('a')) selectItem(i); });
        frag.appendChild(card);
    });
    container.appendChild(frag);
}

function renderCard(item, index) {
    const status = getStatus(item.statusForNotify);
    const code = item.notifyNo || item.planNo || '';
    const bidName = Array.isArray(item.bidName) ? item.bidName[0] : (item.bidName || item.name || '');
    const investor = item.investorName || item.procuringEntityName || '';
    const price = formatPrice(Array.isArray(item.bidPrice) ? item.bidPrice[0] : item.bidPrice);
    const date = formatDate(item.publicDate);
    const closeDate = item.bidCloseDate ? formatDate(item.bidCloseDate) : '';
    const isSelected = state.selectedItem === index ? ' dcard--selected' : '';
    const tabBadge = (state.mode === 'search' && item._tabKey && TAB_BADGE[item._tabKey])
        ? '<span class="dcard__tab-badge dcard__tab-badge--' + TAB_BADGE[item._tabKey].cls + '">' + TAB_BADGE[item._tabKey].label + '</span>' : '';
    const loc = item.locations && item.locations[0] ? item.locations[0].provName : '';
    let winningHtml = '';
    if (item.statusForNotify === 'CNTTT' && item.contractorName?.length) {
        const names = Array.isArray(item.contractorName) ? item.contractorName : [item.contractorName];
        winningHtml = '<div class="dcard__winning">' + escHtml(names[0]) + (names.length > 1 ? ' (+' + (names.length-1) + ')' : '') + '</div>';
    }
    return '<div class="dcard' + isSelected + '" data-index="' + index + '">' +
        '<div class="dcard__top"><span class="dcard__code">' + (item.notifyNo ? share.tbmt(code) : escHtml(code)) + '</span><span class="dcard__status dcard__status--' + status.cls + '">' + escHtml(status.label) + '</span>' + tabBadge + '<span class="dcard__date">Đăng: ' + date + '</span></div>' +
        '<div class="dcard__name">' + escHtml(bidName) + '</div>' +
        '<div class="dcard__investor">' + escHtml(investor) + '</div>' +
        '<div class="dcard__bottom"><span class="dcard__price">💰 ' + price + '</span>' +
        (closeDate ? '<span class="dcard__close-date">Đóng: ' + closeDate + '</span>' : '') +
        (loc ? '<span class="dcard__location">📍 ' + escHtml(loc) + '</span>' : '') + '</div>' +
        winningHtml + '</div>';
}

function selectItem(index, restoring = false) {
    state.selectedItem = index;
    const item = state.results[index];
    if (!item) return;
    document.querySelectorAll('.dcard').forEach((c, i) => c.classList.toggle('dcard--selected', i === index));
    const version = ++detailVersion;
    const plan = item._tabKey === 'khlcnt';
    share.save({...currentLink, ...(plan ? {planNo:item.planNo} : {notifyNo:item.notifyNo})}, restoring);
    $('d-detail').scrollTop = 0;
    if (plan) loadKhlcntDetail(item, version);
    else showTbmtDetail(item, version);
}

function showTbmtDetail(item, version) {
    const status = getStatus(item.statusForNotify);
    const code = item.notifyNo || '';
    const planNo = item.planNo || '';
    const bidName = Array.isArray(item.bidName) ? item.bidName[0] : (item.bidName || '');
    const investor = item.investorName || item.procuringEntityName || '';
    const prices = Array.isArray(item.bidPrice) ? item.bidPrice : [item.bidPrice];
    const investField = Array.isArray(item.investField) ? item.investField.map(f => INVEST_FIELD_MAP[f] || f).join(', ') : '';
    const loc = item.locations && item.locations[0] ? item.locations[0].provName : '';
    const linkType = 'tbmt';

    let html = '<div class="ddetail__section"><div class="ddetail__status dcard__status--' + status.cls + '">' + escHtml(status.label) + '</div>' +
        '<table class="ddetail__table">' +
        '<tr><th>Mã TBMT</th><td><a href="' + MSC_BASE + '?render=url-redirect&type=' + linkType + '&code=' + encodeURIComponent(code) + '" target="_blank" class="ddetail__link">' + escHtml(code) + ' ↗</a></td></tr>' +
        '<tr><th>Mã KHLCNT</th><td>' + (planNo ? '<a href="' + MSC_BASE + '?render=url-redirect&type=khlcnt&code=' + encodeURIComponent(planNo) + '" target="_blank" class="ddetail__link">' + escHtml(planNo) + ' ↗</a>' : '—') + '</td></tr>' +
        '<tr><th>Tên gói thầu</th><td>' + escHtml(bidName) + '</td></tr>' +
        '<tr><th>Chủ đầu tư</th><td>' + escHtml(investor) + '</td></tr>' +
        '<tr><th>Giá gói thầu</th><td>' + prices.map(formatPrice).join('<br>') + '</td></tr>' +
        '<tr><th>Lĩnh vực</th><td>' + escHtml(investField) + '</td></tr>' +
        '<tr><th>Hình thức</th><td>' + escHtml(item.bidForm || '—') + '</td></tr>' +
        '<tr><th>Phương thức</th><td>' + escHtml(item.bidMode || '—') + '</td></tr>' +
        '<tr><th>Địa điểm</th><td>' + escHtml(loc) + '</td></tr>' +
        '<tr><th>Ngày đăng tải</th><td>' + formatDate(item.publicDate) + '</td></tr>' +
        '<tr><th>Thời điểm mở thầu</th><td>' + formatDate(item.bidOpenDate) + '</td></tr>' +
        '<tr><th>Thời điểm đóng thầu</th><td>' + formatDate(item.bidCloseDate) + '</td></tr>' +
        '</table></div>';

    const awarded = item.statusForNotify === 'CNTTT';
    if (awarded) html += '<section class="ddetail__section" id="awards" aria-live="polite"></section>';

    html += '<div class="ddetail__section ddetail__actions"><a href="' + MSC_BASE + '?render=url-redirect&type=' + linkType + '&code=' + encodeURIComponent(code) + '" target="_blank" class="ddetail__ext-link">🔗 Mở trên muasamcong.mpi.gov.vn</a></div>';
    $('d-detail-title').textContent = code;
    $('d-detail-body').innerHTML = html;
    showDetail();
    if (awarded) loadAwards(item, version);
}

async function loadKhlcntDetail(item, version) {
    $('d-detail-title').textContent = item.planNo || 'KHLCNT';
    $('d-detail-body').innerHTML = '<div class="dloading"><div class="dloading__spinner"></div><p>Đang tải chi tiết...</p></div>';
    showDetail();
    try {
        const data = await postJSON(API.KHLCNT_DETAIL, { id: item.id });
        if (version !== detailVersion) return;
        if (data) renderKhlcntDetail(item, data);
        else $('d-detail-body').innerHTML = '<p>Không tải được chi tiết.</p>';
    } catch (e) {
        if (version !== detailVersion) return;
        $('d-detail-body').innerHTML = '<p>Lỗi khi tải chi tiết.</p>';
    }
}

function renderKhlcntDetail(item, data) {
    const plan = data.bidPoBidpPlanProjectDetailView || {};
    const bidList = data.bidpPlanDetailToProjectList || [];
    const planNo = plan.planNo || item.planNo || '';
    let html = '<div class="ddetail__section"><table class="ddetail__table">' +
        '<tr><th>Mã KHLCNT</th><td><a href="' + MSC_BASE + '?render=url-redirect&type=khlcnt&code=' + encodeURIComponent(planNo) + '" target="_blank" class="ddetail__link">' + escHtml(planNo) + ' ↗</a></td></tr>' +
        '<tr><th>Tên kế hoạch</th><td>' + escHtml(plan.name || '—') + '</td></tr>' +
        '<tr><th>Chủ đầu tư</th><td>' + escHtml(plan.investorName || '—') + '</td></tr>' +
        '<tr><th>Số quyết định</th><td>' + (plan.decisionNo || '—') + '</td></tr>' +
        '<tr><th>Ngày phê duyệt</th><td>' + formatDate(plan.decisionDate) + '</td></tr>' +
        '<tr><th>Tổng mức đầu tư</th><td>' + formatPrice(plan.investTotal) + '</td></tr>' +
        '<tr><th>Số gói thầu</th><td>' + (plan.bidPack || bidList.length) + '</td></tr>' +
        '</table></div>';
    if (bidList.length > 0) {
        html += '<div class="ddetail__section"><h4 class="ddetail__section-title">📦 Danh mục gói thầu (' + bidList.length + ')</h4>' +
            '<table class="ddetail__data-table"><thead><tr><th>#</th><th>Tên gói thầu</th><th>Giá gói thầu</th><th>Hình thức</th></tr></thead><tbody>' +
            bidList.map((b, i) => '<tr><td>' + (i+1) + '</td><td>' + escHtml(b.bidName || '') + '</td><td>' + formatPrice(b.bidPrice) + '</td><td>' + (b.bidForm || '') + '</td></tr>').join('') +
            '</tbody></table></div>';
    }
    html += '<div class="ddetail__section ddetail__actions"><a href="' + MSC_BASE + '?render=url-redirect&type=khlcnt&code=' + encodeURIComponent(planNo) + '" target="_blank" class="ddetail__ext-link">🔗 Mở trên muasamcong.mpi.gov.vn</a></div>';
    $('d-detail-body').innerHTML = html;
}

function showDetail() { $('d-detail').classList.remove('hidden'); $('d-detail').classList.add('ddetail--open'); }
function hideDetail() {
    ++detailVersion;
    $('d-detail').classList.add('hidden'); $('d-detail').classList.remove('ddetail--open');
    state.selectedItem = null;
    document.querySelectorAll('.dcard').forEach(c => c.classList.remove('dcard--selected'));
}

function renderPagination() {
    const totalPages = Math.ceil(state.totalElements / state.pageSize);
    const container = $('d-pagination');
    if (totalPages <= 1) { container.innerHTML = ''; return; }
    let html = '<button class="dpag__btn" ' + (state.page === 0 ? 'disabled' : '') + ' onclick="goPage(' + (state.page-1) + ')">«</button>';
    const range = getPageRange(state.page, totalPages, 5);
    if (range[0] > 0) { html += '<button class="dpag__btn" onclick="goPage(0)">1</button>'; if (range[0] > 1) html += '<span class="dpag__dots">…</span>'; }
    for (let p = range[0]; p <= range[1]; p++) html += '<button class="dpag__btn' + (p === state.page ? ' dpag__btn--active' : '') + '" onclick="goPage(' + p + ')">' + (p+1) + '</button>';
    if (range[1] < totalPages-1) { if (range[1] < totalPages-2) html += '<span class="dpag__dots">…</span>'; html += '<button class="dpag__btn" onclick="goPage(' + (totalPages-1) + ')">' + totalPages + '</button>'; }
    html += '<button class="dpag__btn" ' + (state.page >= totalPages-1 ? 'disabled' : '') + ' onclick="goPage(' + (state.page+1) + ')">»</button>';
    container.innerHTML = html;
}

function goPage(p) {
    state.page = p;
    if (state.mode === 'search') doGlobalSearch($('d-keyword').value.trim());
    else doBrowse();
    $('d-list-scroll').scrollTo({ top: 0, behavior: 'smooth' });
}

function getPageRange(current, total, size) {
    let start = Math.max(0, current - Math.floor(size / 2));
    let end = Math.min(total-1, start+size-1);
    start = Math.max(0, end-size+1);
    return [start, end];
}

function renderStats() {
    $('d-total').textContent = state.totalElements.toLocaleString('vi-VN');
    const badge = $('d-mode-badge');
    if (badge) badge.style.display = state.mode === 'search' ? 'none' : '';
}

function getStatus(code) { return STATUS_MAP[code || ''] || { label: code || '', cls: 'default' }; }

function formatPrice(val) {
    if (!val && val !== 0) return '—';
    const n = parseFloat(val);
    if (isNaN(n)) return '—';
    if (n >= 1e9) return (n/1e9).toFixed(2).replace(/\.?0+$/, '') + ' tỷ';
    if (n >= 1e6) return (n/1e6).toFixed(1).replace(/\.?0+$/, '') + ' triệu';
    return n.toLocaleString('vi-VN') + ' ₫';
}

function formatDate(str) {
    if (!str) return '—';
    const d = new Date(str);
    if (isNaN(d)) return str;
    return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function escHtml(s) {
    if (!s) return '';
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
}

function showLoading(show) {
    const loader = $('d-loading');
    if (!loader) return;
    loader.classList.toggle('hidden', !show);
    $('d-list-scroll').querySelectorAll('.dcard').forEach(c => c.classList.toggle('hidden', show));
}

function showEmpty(msg) { const el = $('d-empty'); if (el) { el.textContent = msg || ''; el.classList.remove('hidden'); } }
function hideEmpty() { const el = $('d-empty'); if (el) el.classList.add('hidden'); }

async function postJSON(url, payload, timeoutMs = 30000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal,
        });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
    } finally {
        clearTimeout(timer);
    }
}

function awardRows(result) {
    const lots = result?.lotResultDTO?.length ? result.lotResultDTO : [result];
    return lots.flatMap(lot => (lot?.contractorList || [])
        .filter(c => c.bidResult == null ? !!lot.winningCode && lot.winningCode === c.orgCode : String(c.bidResult) === '1')
        .map(c => ({
            lot: lot.lotNo || '—', title: lot.lotName || lot.bidName || '',
            name: c.ventureName || c.orgFullname || c.newContractorName || c.contractorName || c.orgCode || '—',
            price: c.bidWiningPrice ?? c.bidWinningPrice
        })));
}

async function loadAwards(item, version) {
    const panel = $('awards');
    const heading = '<h4 class="ddetail__section-title">🏆 Nhà thầu trúng thầu</h4>';
    panel.innerHTML = heading + 'Đang tải kết quả theo lô…';
    try {
        if (!item.inputResultId) throw new Error();
        const data = await postJSON(API.RESULT, {id:item.inputResultId});
        if (version !== detailVersion) return;
        const rows = awardRows(data.bideContractorInputResultDTO);
        if (!rows.length) throw new Error();
        const money = new Intl.NumberFormat('vi-VN', {maximumFractionDigits: 10});
        panel.innerHTML = heading + '<div class="award-scroll"><table class="ddetail__data-table">' +
            '<caption>' + rows.length + ' dòng kết quả trúng thầu</caption>' +
            '<thead><tr><th>Mã lô / Tên lô</th><th>Nhà thầu</th><th>Giá trúng (₫)</th></tr></thead><tbody>' +
            rows.map(r => '<tr><td><strong>' + escHtml(r.lot) + '</strong><br>' + escHtml(r.title) +
                '</td><td>' + escHtml(r.name) + '</td><td>' +
                (r.price != null && r.price !== '' && Number.isFinite(Number(r.price)) ? money.format(r.price) : '—') +
                '</td></tr>').join('') + '</tbody></table></div>';
    } catch {
        if (version !== detailVersion) return;
        const names = [item.contractorName].flat().filter(Boolean);
        panel.innerHTML = heading + '<p>Chưa có dữ liệu chi tiết theo lô. Vui lòng đối chiếu tại Mua sắm công.</p>' +
            (names.length ? '<p>Tên từ kết quả tìm kiếm</p><ul>' + names.map(n => '<li>' + escHtml(n) + '</li>').join('') + '</ul>' : '') +
            (item.inputResultId ? '<button type="button" class="dfilter__btn">Thử lại</button>' : '');
        panel.querySelector('button')?.addEventListener('click', () => loadAwards(item, version));
    }
}
