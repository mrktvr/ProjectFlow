import {windowRows,ROW_HEIGHT,VIEW_HEIGHT} from '../optimized/features/tasks/model/windowRows.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
for(const count of [0,1,7,10,3335,10000]){
  test('Coverage, focus and scroll geometry for '+count+' records',()=>{
    for(let pos=0;pos<=count*ROW_HEIGHT+500;pos+=103){
      for(const focus of [null,0,Math.floor(count/2),count-1]){
        const rows=windowRows(count,pos,focus);
        let cursor=0;
        const indices=[];
        for(const r of rows){
          assert.equal(r.index,cursor);
          if(!r.gap) indices.push(r.index);
          cursor+=r.gap||1;
        }
        assert.equal(cursor,count);
        assert.ok(indices.length<=17);
        if(count && focus!==null) assert.ok(indices.includes(focus));
        for(let i=Math.max(0,Math.floor(pos/ROW_HEIGHT)-1);i<Math.min(count,Math.ceil((pos+VIEW_HEIGHT)/ROW_HEIGHT));i++) assert.ok(indices.includes(i));
      }
    }
  });
}
