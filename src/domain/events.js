const patterns={garbha:/गर्भ/,janma:/जन्म/,tap:/तप/,gyan:/ज्ञान/,moksha:/मोक्ष/};
export function isKalyanakEvent(text){return typeof text==='string'&&text.includes('कल्याणक');}
export function classifyKalyanakCategories(text){if(typeof text!=='string')return [];return Object.entries(patterns).filter(([,p])=>p.test(text)).map(([k])=>k);}
export function isBasicKalyanak(text){const cats=classifyKalyanakCategories(text);return cats.length>0&&cats.every(k=>k==='janma'||k==='moksha');}
