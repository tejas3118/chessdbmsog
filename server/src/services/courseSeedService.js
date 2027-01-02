export function parseCourseCsv(text) {
  function fields(line) {
    return (line.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g) || []).map(x=>x.replace(/,$/,'').replace(/^"|"$/g,'').replace(/""/g,'"')).filter((x,i,a)=>i<a.length-1 || x!=='');
  }
  const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());
  const headers=fields(lines.shift());
  return lines.map(line=>Object.fromEntries(fields(line).map((v,i)=>[headers[i],v])));
}
export const placeholder='/course-placeholder.svg';
function clearlyNonEnglish(data) {
  const language=data.language || data.language_code;
  if (language && !/^en(?:[-_]|$)|^english$/i.test(language)) return true;
  const title=String(data.title || '');
  return /[\p{Script=Devanagari}\p{Script=Arabic}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(title) ||
    /\b(hindi|urdu|spanish|russian|french|german|portuguese|bengali|tamil|hindi mein)\b/i.test(title);
}
export async function checkYoutube(url,fetcher=fetch) {
  let parsed;
  try { parsed=new URL(url); } catch { return {status:'skipped',url}; }
  const id=parsed.searchParams.get('list') || parsed.searchParams.get('v');
  if (parsed.hostname!=='www.youtube.com' || !id || !/^[\w-]+$/.test(id)) return {status:'skipped',url};
  try {
    const endpoint=new URL('https://www.youtube.com/oembed');
    endpoint.searchParams.set('url',url); endpoint.searchParams.set('format','json');
    const response=await fetcher(endpoint,{signal:AbortSignal.timeout(8000)});
    if ([400,404,410].includes(response.status)) return {status:'skipped',url};
    if (!response.ok) return {status:'unverified',id,url,author:'YouTube',thumbnail:placeholder};
    let data;
    try { data=await response.json(); } catch { return {status:'skipped',url}; }
    if (!data.title || !data.author_name || !data.thumbnail_url || clearlyNonEnglish(data)) return {status:'skipped',url};
    if (!/chess|opening|endgame|rating|checkmate|grandmaster|sicilian|gambit|pawn|minority attack|caro.kann|vienna|strategy|middlegame|defen[cs]e|mate|repertoire/i.test(data.title))
      return {status:'skipped',url};
    return {status:'verified',id,url,title:data.title,author:data.author_name,thumbnail:data.thumbnail_url};
  } catch {
    return {status:'unverified',id,url,author:'YouTube',thumbnail:placeholder};
  }
}
export async function prepareCourses(rows,fetcher=fetch) {
  const courses=[],reports=[];
  for (const row of rows) {
    const checked=[];
    for (const url of row.links.split('|')) {
      const result=await checkYoutube(url,fetcher);
      reports.push({url,status:result.status});
      if (result.status!=='skipped') checked.push(result);
    }
    if (!checked.length) continue;
    const meta=checked.find(x=>x.status==='verified') || checked[0];
    const useYoutubeTitle=row.key.startsWith('yt-') && meta.status==='verified';
    courses.push({...row,title:useYoutubeTitle ? meta.title : row.title,fallbackTitle:row.title,useYoutubeTitle:useYoutubeTitle ? 1 : 0,
      author:meta.author,thumbnail:meta.thumbnail,
      items:checked.map((x,i)=>({id:x.id,title:x.title || row.title+' — Lesson '+(i+1)}))});
  }
  return {courses,reports};
}

