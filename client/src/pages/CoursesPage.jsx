import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import './CoursesPage.css';

function CourseCard({ course:c }) {
  return <Link className="course-card" to={'/courses/'+c.id}>
    <img className="course-card-image" src={c.thumbnail_url} alt="" onError={e=>{
      if (!e.currentTarget.src.endsWith('/course-placeholder.svg')) e.currentTarget.src='/course-placeholder.svg';
    }} />
    <div className="course-card-copy">
      <strong className="course-card-title">{c.title}</strong>
      <span className="course-card-author">{c.author}</span>
    </div>
    <div className="course-card-meta">
      <div className="course-badges"><span className="course-badge">{c.level}</span><span className="course-badge">{c.category}</span></div>
      <span className="course-rating">{c.review_count ? <><span aria-hidden="true">★</span> {Number(c.rating).toFixed(1)} ({c.review_count})</> : 'No reviews'}</span>
    </div>
    {!!c.enrolled && <div className="course-progress" role="progressbar" aria-label="Course completion" aria-valuenow={Math.round(c.percent)} aria-valuemin={0} aria-valuemax={100}><i style={{width:c.percent+'%'}} /></div>}
  </Link>;
}
export function CoursesPage() {
  const [tab,setTab]=useState('your'), [q,setQ]=useState(''), [level,setLevel]=useState(''), [language,setLanguage]=useState('');
  const [all,setAll]=useState([]), [error,setError]=useState(''), [loading,setLoading]=useState(true);
  useEffect(()=>{
    let active=true;
    apiFetch('/api/courses').then(d=>{if(active)setAll(d.courses);}).catch(e=>{if(active)setError(e.message);})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[]);
  const filtered=all.filter(c=>(!q || (c.title+' '+c.author).toLowerCase().includes(q.trim().toLowerCase())) &&
    (!level || c.level===level) && (!language || c.language===language));
  const yours=all.filter(c=>c.enrolled);
  function clear(){setQ('');setLevel('');setLanguage('');}
  return <div className="courses-page">
    <h1>▤ &nbsp;Courses</h1>
    <div className="courses-layout">
      <section className="courses-main">
        <div className="course-tabs" role="tablist">
          <button role="tab" aria-selected={tab==='your'} onClick={()=>setTab('your')}>Your Courses</button>
          <button role="tab" aria-selected={tab==='all'} onClick={()=>setTab('all')}>All Courses</button>
        </div>
        {error && <p role="alert">{error}</p>}
        {loading ? <p>Loading courses…</p> : tab==='your' ? yours.length ?
          <div className="course-grid">{yours.map(c=><CourseCard key={c.id} course={c}/>)}</div> :
          <div className="course-empty"><div aria-hidden="true" className="course-pawn">♟</div>
            <strong>You don’t have any courses</strong><p>Explore free courses for all skill levels.</p>
            <button className="btn btn-primary" onClick={()=>setTab('all')}>Explore Courses</button></div>
          : <>
            <div className="course-search"><input aria-label="Search by title or author" placeholder="Search by title or author" value={q} onChange={e=>setQ(e.target.value)}/></div>
            <div className="course-count">{filtered.length} Courses</div>
            {filtered.length ? <div className="course-grid">{filtered.map(c=><CourseCard key={c.id} course={c}/>)}</div> :
              <p>No courses match these filters.</p>}
          </>}
      </section>
      <aside className="courses-aside">
        {tab==='your' ? <div className="course-panel"><strong>Explore free courses</strong>
          <p>Find lessons for your skill level.</p><button className="btn btn-primary" onClick={()=>setTab('all')}>All Courses</button></div> :
          <div className="course-panel"><h3>Filters</h3>
            <label>Level<select value={level} onChange={e=>setLevel(e.target.value)}><option value="">All levels</option>
              {[...new Set(all.map(c=>c.level))].map(x=><option key={x}>{x}</option>)}</select></label>
            <label>Language<select value={language} onChange={e=>setLanguage(e.target.value)}><option value="">All languages</option>
              {[...new Set(all.map(c=>c.language))].map(x=><option key={x}>{x}</option>)}</select></label>
            <button className="btn btn-secondary" onClick={clear}>Clear Filters</button>
          </div>}
      </aside>
    </div>
  </div>;
}
export function CourseDetailPage() {
  const {id}=useParams(), {user}=useAuth();
  const [course,setCourse]=useState(null), [error,setError]=useState(''), [rating,setRating]=useState(5), [review,setReview]=useState('');
  async function load(){const d=await apiFetch('/api/courses/'+id);setCourse(d.course);}
  useEffect(()=>{setCourse(null);load().catch(e=>setError(e.message));},[id,user]);
  async function action(path,options){try{setError('');await apiFetch('/api/courses/'+id+path,options);await load();}catch(e){setError(e.message);}}
  if (!course) return <div className="card">{error || 'Loading course…'}</div>;
  const own=course.reviews.find(r=>r.user_id===user?.id);
  return <div className="courses-page course-detail">
    <Link className="course-back" to="/courses">← Courses</Link>
    <h1>{course.title}</h1>
    <div className="course-detail-header"><img src={course.thumbnail_url} alt="" onError={e=>{
      if (!e.currentTarget.src.endsWith('/course-placeholder.svg')) e.currentTarget.src='/course-placeholder.svg';
    }}/>
      <div className="course-detail-info"><p className="course-detail-author">{course.author}</p>
      <div className="course-badges"><span className="course-badge">{course.level}</span><span className="course-badge">{course.category}</span><span className="course-badge">{course.language}</span></div>
      <p>{course.description}</p>
      {course.enrolled ? <strong>Enrolled</strong> : user ?
        <button className="btn btn-primary" onClick={()=>action('/enroll',{method:'POST'})}>Enroll free</button> :
        <Link className="btn btn-primary" to="/login">Sign in to enroll</Link>}</div></div>
    {error && <p role="alert">{error}</p>}
    <section className="course-detail-section"><h2>Lessons</h2><ol className="course-lessons">{course.lessons.map(l=><li key={l.id}>
      <Link to={'/learn/'+l.id}>{l.title}</Link>
      {course.enrolled && <button className="btn btn-secondary" disabled={!!l.completed}
        onClick={()=>action('/lessons/'+l.id+'/complete',{method:'POST'})}>{l.completed?'Completed':'Mark complete'}</button>}
    </li>)}</ol></section>
    <section className="course-detail-section"><h2>Reviews</h2>
    {course.reviews.map(r=><p className="course-review" key={r.user_id}><strong>{r.username} · {r.rating} ★</strong> {r.review}</p>)}
    {!!course.enrolled && <form onSubmit={e=>{e.preventDefault();action('/review',{method:'PUT',body:JSON.stringify({rating:Number(rating),review})});}}>
      <label>Rating <select value={rating} onChange={e=>setRating(e.target.value)}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
      <label>Review <textarea maxLength={2000} value={review} onChange={e=>setReview(e.target.value)}/></label>
      <button className="btn btn-primary">{own?'Update review':'Save review'}</button>
    </form>}</section>
  </div>;
}

