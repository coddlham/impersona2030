import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
const views=import.meta.glob('./S*.tsx',{eager:true,import:'default'});
const heights=[955,614,394,978,1175,966,1293,457,427,1188,1235,1201,1057,1137,1146,1290,1173,991];
const images=import.meta.glob('./assets/*',{eager:true,query:'?inline',import:'default'});
const asset=name=>images['./assets/'+name];
const cards=[['Letter','편지','2851e.png','#f1d6ff'],['Telegram','전보','47e97.png','#dfaafb'],['Telephone','전화','4faa1.png','#da90fb'],['Messenger','메신저','96358.png','#ce6bff'],['AI Agent','에이전트','44202.png','#b331f3']];
const roles=[['Connection','일상 교류','bi_chat.svg'],['Expression','감정 표현','iconoven_call-block.svg'],['Coordination','관계 조율','carbon_calendar.svg']];
const clamp=n=>Math.max(0,Math.min(1,n));
function Communication(){
 const ref=useRef(null),[position,setPosition]=useState(0);
 useEffect(()=>{
  function update(){const r=ref.current.closest('.timeline').getBoundingClientRect();setPosition(4*clamp((-r.top/(r.height-innerHeight)-.04)/.88));}
  update();window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);
  return()=>{window.removeEventListener('scroll',update);window.removeEventListener('resize',update)};
 },[]);
 const widths=cards.map((_,i)=>288+110*clamp(1-Math.abs(i-position)));
 let edge=0;const centers=widths.map(w=>{const center=edge+w/2;edge+=w+20;return center});
 const i=Math.floor(position),center=centers[i]+(centers[Math.min(i+1,4)]-centers[i])*(position-i);
 return <div ref={ref} className="communication"><header><b>Background</b><h2>소통의 방식은 끊임없이 진화해왔습니다.</h2><p>The way we communicate has continuously evolved.</p></header>{cards.map(([name,label,img,color],i)=><article key={name} style={{left:720+centers[i]-center,scale:widths[i]/398,background:'radial-gradient(ellipse,#f2deff,'+color+' 80%)'}}><h3>{name}</h3><p>{label}</p><img src={asset(img)} alt=""/></article>)}<aside style={{left:720+edge-center,opacity:clamp((position-3.6)/.4)}}><strong>Things the Agent Takes Over</strong>{roles.map(([title,label,icon])=><div key={title}><img src={asset(icon)} alt=""/><span>{title}<small>{label}</small></span></div>)}</aside></div>
}
function Years(){return <div className="years"><div>{[2026,2027,2028,2029,2030].map(y=><p key={y}>{y}</p>)}</div></div>}
function App(){
 useEffect(()=>{
 const resize=()=>document.documentElement.style.setProperty('--zoom',Math.min(document.documentElement.clientWidth,1920)/1440);
 resize();window.addEventListener('resize',resize);
 const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target);}}));
 document.querySelectorAll('section').forEach(el=>observer.observe(el));
 const reel=document.querySelector('.years'),yo=new IntersectionObserver(([e])=>{if(e.intersectionRatio>=.5){reel.classList.add('rolling');yo.disconnect()}},{threshold:.5});yo.observe(reel);
 return()=>{observer.disconnect();yo.disconnect();window.removeEventListener('resize',resize)};
 },[]);
 return <main>{heights.map((height,i)=>{const View=views['./S'+(i+1)+'.tsx'];const frame=<div className="frame" style={{height}}>{i===2?<Years/>:i===3?<Communication/>:<View/>}</div>;return <section className={i===3?'timeline':''} key={i}>{i===3?<div className="sticky-stage">{frame}</div>:frame}</section>})}</main>
}
createRoot(document.getElementById('root')).render(<App/>);
