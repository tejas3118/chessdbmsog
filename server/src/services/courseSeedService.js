export function parseCourseCsv(text) {
  function fields(line) {
    return (line.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g) || []).filter(x=>x!==null).map(x=>x.replace(/,$/,'').replace(/^"|"$/g,'').replace(/""/g,'"')).filter((x,i,a)=>i<a.length-1 || x!=='');
  }
  const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());
  const headers=fields(lines.shift());
  return lines.map(line=>Object.fromEntries(fields(line).map((v,i)=>[headers[i],v])));
}
export const placeholder='/course-placeholder.svg';
export async function checkYoutube(url,fetcher=fetch) {
  const parsed=new URL(url);
  const id=parsed.searchParams.get('list') || parsed.searchParams.get('v');
  if (parsed.hostname!=='www.youtube.com' || !id || !/^[\w-]+$/.test(id)) return { status:'skipped',url };
  try {
    const endpoint=new URL('https://www.youtube.com/oembed');
    endpoint.searchParams.set('url',url);
    endpoint.searchParams.set('format','json');
    const response=await fetcher(endpoint,{ signal:AbortSignal.timeout(8000) });
    if ([400,404,410].includes(response.status)) return { status:'skipped',url };
    if (!response.ok) return { status:'unverified',id,url,author:'YouTube',thumbnail:placeholder };
    let data;
    try { data=await response.json(); } catch { return { status:'skipped',url }; }
    if (!data.title || !data.author_name || !data.thumbnail_url) return { status:'skipped',url };
    // Reject clearly unrelated titles while allowing generic chess series titles.
    if (!/chess|opening|endgame|rating|checkmate|grandmaster|sicilian|gambit|chessboard|शतरंज|चेस/i.test(data.title))
      return { status:'skipped',url };
    return { status:'verified',id,url,title:data.title,author:data.author_name,thumbnail:data.thumbnail_url };
  } catch {
    return { status:'unverified',id,url,author:'YouTube',thumbnail:placeholder };
  }
}
export async function prepareCourses(rows,fetcher=fetch) {
  const courses=[], reports=[];
  for (const row of rows) {
    const checked=[];
    for (const url of row.links.split('|')) {
      const result=await checkYoutube(url,fetcher);
      reports.push({ url,status:result.status });
      if (result.status!=='skipped') checked.push(result);
    }
    if (!checked.length) continue;
    const meta=checked.find(x=>x.status==='verified') || checked[0];
    courses.push({ ...row,author:meta.author,thumbnail:meta.thumbnail,
      items:checked.map((x,i)=>({ id:x.id,title:x.title || row.title+' — Lesson '+(i+1) })) });
  }
  return { courses,reports };
}

