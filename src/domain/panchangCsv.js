export function parseCsvRows(input) {
 const text=String(input??'').replace(/^\uFEFF/,''); const rows=[]; let row=[]; let field=''; let quoted=false;
 for(let i=0;i<text.length;i++){const ch=text[i];if(quoted){if(ch==='"'){if(text[i+1]==='"'){field+='"';i++;}else quoted=false;}else field+=ch;}
 else if(ch==='"'&&field.length===0)quoted=true;else if(ch===','){row.push(field.trim());field='';}
 else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(field.trim());field='';if(row.some(v=>v!==''))rows.push(row);row=[];}else field+=ch;}
 if(quoted)throw new Error('Malformed CSV: unterminated quoted field');if(field.length||row.length){row.push(field.trim());if(row.some(v=>v!==''))rows.push(row);}return rows;
}
const MONTHS={Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
export function csvDateToKey(value){const m=String(value).trim().match(/^(\d{2})-([A-Za-z]{3})-(\d{4})$/);if(!m||!MONTHS[m[2]])throw new Error('Invalid Panchang date: '+value);return m[3]+'-'+MONTHS[m[2]]+'-'+m[1];}
