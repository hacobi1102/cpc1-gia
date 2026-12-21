const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = name => fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8');

test('Giữ từng lô, bỏ nhà thầu không trúng và không ghép giá theo thứ tự tên', () => {
    const rows = vm.runInNewContext(source('dashboard') + '\nawardRows', {
        document: {addEventListener() {}}, share: {initial: new URLSearchParams()}
    });
    const data = rows({lotResultDTO: [
        {lotNo:'A', contractorList:[
            {orgFullname:'X', bidResult:0, bidWiningPrice:10},
            {orgFullname:'Y', bidResult:1, bidWiningPrice:840}]},
        {lotNo:'B', contractorList:[{orgFullname:'Y', bidResult:'1', bidWiningPrice:15960}]},
        {lotNo:'C', winningCode:'x', contractorList:[{orgCode:'x', bidWiningPrice:0}]}
    ]});
    assert.deepEqual(Array.from(data, r => [r.lot,r.name,r.price]),
        [['A','Y',840],['B','Y',15960],['C','x',0]]);
    assert.equal(rows({}).length, 0);
});

test('Chia sẻ giữ ngày trống, ký tự đặc biệt và trang kết quả', () => {
    let saved;
    const share = vm.runInNewContext(source('share') + '\nshare', {
        document:{getElementById:()=>({})}, window:{addEventListener(){}},
        location:new URL('http://localhost/?page=3'), URL, URLSearchParams,
        history:{pushState:(_,title,url)=>saved=url.searchParams}
    });
    assert.equal(share.page,2);
    share.save({q:'Thuốc A+B & C',from:'',to:'',page:3});
    assert.equal(saved.get('q'),'Thuốc A+B & C');
    assert.equal(saved.get('from'),'');
    assert.equal(saved.get('to'),'');
    assert.equal(saved.get('page'),'3');
});
