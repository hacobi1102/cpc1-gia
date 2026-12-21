const share = (() => {
    const initial = new URLSearchParams(location.search);
    const button = document.getElementById('share-link');
    const label = button.textContent;
    let timer;
    button.onclick = async () => {
        try {
            await navigator.clipboard.writeText(location.href);
            button.textContent = '✓ Đã sao chép';
            clearTimeout(timer);
            timer = setTimeout(() => button.textContent = label, 1800);
        } catch {
            window.prompt('Sao chép liên kết', location.href);
        }
    };
    window.addEventListener('popstate', () => location.reload());

    function save(values, replace = false) {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(values)) {
            if (value != null && (value !== '' || key === 'from' || key === 'to')) params.set(key, value);
        }
        const url = new URL(location.href);
        url.search = params.toString();
        if (url.href !== location.href) {
            history[replace ? 'replaceState' : 'pushState'](null, '', url);
        }
        button.disabled = !url.search;
    }

    function restore(fields) {
        for (const [key, id] of Object.entries(fields)) {
            const el = document.getElementById(id);
            if (!el || !initial.has(key)) continue;
            const value = initial.get(key);
            if (el.options && !Array.from(el.options).some(o => o.value === value)) continue;
            if (el._flatpickr && !value) el._flatpickr.clear(false);
            else if (el._flatpickr) el._flatpickr.setDate(value, false, 'd/m/Y');
            else el.value = value;
        }
    }

    function read(fields) {
        return Object.fromEntries(Object.entries(fields).map(([key,id]) =>
            [key, document.getElementById(id)?.value.trim()]));
    }

    function tbmt(code) {
        const url = 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection?render=url-redirect&amp;type=tbmt&amp;code=';
        const text = document.createElement('span');
        text.textContent = code;
        return '<a target="_blank" rel="noopener noreferrer" href="' + url + encodeURIComponent(code) + '">' + text.innerHTML + '</a>';
    }
    const page = Number(initial.get('page'));
    return {initial, save, restore, read, tbmt, page: Number.isSafeInteger(page) && page > 0 ? page - 1 : 0};
})();
