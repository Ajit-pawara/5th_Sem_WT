const $=id=>document.getElementById(id);
let currentUser=null;
let currentMonth=new Date().getMonth(), currentYear=new Date().getFullYear();

const seedLeaves=[
 {id:1,type:"Casual Leave",from:"2026-09-12",to:"2026-09-14",days:3,applied:"2026-09-10",status:"Approved",reason:"Personal work"},
 {id:2,type:"Sick Leave",from:"2026-09-20",to:"2026-09-21",days:2,applied:"2026-09-19",status:"Pending",reason:"Not feeling well"},
 {id:3,type:"Earned Leave",from:"2026-08-02",to:"2026-08-05",days:4,applied:"2026-07-29",status:"Approved",reason:"Family function"},
 {id:4,type:"Casual Leave",from:"2026-07-15",to:"2026-07-16",days:2,applied:"2026-07-12",status:"Rejected",reason:"Department schedule conflict"},
 {id:5,type:"Emergency Leave",from:"2026-09-26",to:"2026-09-26",days:1,applied:"2026-09-25",status:"Pending",reason:"Urgent personal work"}
];
let leaves=JSON.parse(localStorage.getItem("flmsLeaves")||"null")||seedLeaves;

function save(){localStorage.setItem("flmsLeaves",JSON.stringify(leaves))}
function togglePassword(){const p=$("loginPassword");p.type=p.type==="password"?"text":"password"}
function showToast(msg){const t=document.createElement("div");t.className="toast";t.textContent=msg;$("toast-container").appendChild(t);setTimeout(()=>t.remove(),2800)}
function login(e){
 e.preventDefault();
 const email=$("loginEmail").value.trim(), pass=$("loginPassword").value;
 if((email==="faculty@gcek.ac.in"&&pass==="123456")||(email==="admin@gcek.ac.in"&&pass==="admin123")){
   currentUser=email.startsWith("admin")?"admin":"faculty"; sessionStorage.setItem("flmsUser",currentUser);startApp();
 }else showToast("Invalid demo credentials. Check the login page.");
}
$("loginForm").addEventListener("submit",login);

function startApp(){
 $("loginPage").classList.add("hidden");$("app").classList.remove("hidden");
 const admin=currentUser==="admin";
 $("adminNav").style.display=admin?"block":"none";
 $("topName").textContent=admin?"Admin":"Robin Pawara";
 $("welcomeName").textContent=admin?"Admin":"Robin";
 $("topRole").textContent=admin?"Administrator":"Faculty";
 $("topAvatar").textContent=admin?"AD":"RP";
 document.querySelectorAll(".nav-item[data-page]").forEach(b=>b.onclick=()=>navigate(b.dataset.page));
 updateStats();renderRecent();renderLeaves();renderAdmin();renderCalendar();renderUpcoming();
 navigate(admin?"admin":"dashboard");
}
function logout(){sessionStorage.removeItem("flmsUser");location.reload()}
function navigate(page){
 if(page==="admin"&&currentUser!=="admin"){showToast("Admin access only.");return}
 document.querySelectorAll(".page").forEach(p=>p.classList.remove("active-page"));
 $("page-"+page).classList.add("active-page");
 document.querySelectorAll(".nav-item[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 $("sidebar").classList.remove("open");
 if(page==="calendar")renderCalendar();
 if(page==="leaves")renderLeaves();
 if(page==="admin")renderAdmin();
}
function toggleSidebar(){$("sidebar").classList.toggle("open")}
function toggleDarkMode(){document.body.classList.toggle("dark");localStorage.setItem("flmsDark",document.body.classList.contains("dark"))}
if(localStorage.getItem("flmsDark")==="true")document.body.classList.add("dark");

function fmt(d){return new Date(d+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"})}
function statusBadge(s){return `<span class="status ${s.toLowerCase()}">${s==="Approved"?"✓":s==="Pending"?"⏳":"×"} ${s}</span>`}
function updateStats(){
 const total=leaves.length,approved=leaves.filter(x=>x.status==="Approved").length,pending=leaves.filter(x=>x.status==="Pending").length,rejected=leaves.filter(x=>x.status==="Rejected").length;
 $("statTotal").textContent=total+7;$("statApproved").textContent=approved+6;$("statPending").textContent=pending;$("statRejected").textContent=rejected;
 $("adminPending").textContent=pending;
}
function renderRecent(){
 const list=[...leaves].sort((a,b)=>b.id-a.id).slice(0,4);
 $("recentLeaves").innerHTML=list.map(x=>`<div class="leave-row"><div class="leave-icon">📄</div><div class="leave-main"><strong>${x.type}</strong><small>${fmt(x.from)} — ${fmt(x.to)} · ${x.days} day${x.days>1?"s":""}</small></div>${statusBadge(x.status)}</div>`).join("");
}
function renderLeaves(){
 const q=($("searchLeaves")?.value||"").toLowerCase(), filter=$("filterStatus")?.value||"All";
 const list=leaves.filter(x=>(filter==="All"||x.status===filter)&&(x.type+" "+x.reason).toLowerCase().includes(q));
 $("leaveTable").innerHTML=list.length?list.map(x=>`<tr><td><strong>${x.type}</strong></td><td>${fmt(x.from)}</td><td>${fmt(x.to)}</td><td>${x.days}</td><td>${fmt(x.applied)}</td><td>${statusBadge(x.status)}</td><td><button class="action-btn" onclick="showDetails(${x.id})">View</button></td></tr>`).join(""):`<tr><td colspan="7" style="text-align:center;color:#9aa1b2;padding:30px">No leave applications found.</td></tr>`;
}
function showDetails(id){
 const x=leaves.find(a=>a.id===id);if(!x)return;
 showToast(`${x.type}: ${x.reason} • ${x.status}`);
}
function renderAdmin(){
 const pending=leaves.filter(x=>x.status==="Pending");
 $("adminTable").innerHTML=pending.length?pending.map(x=>`<tr><td><strong>Robin Pawara</strong></td><td>Information Technology</td><td>${x.type}</td><td>${fmt(x.from)}<br>${fmt(x.to)}</td><td>${x.reason}</td><td><div class="action-group"><button class="action-btn success" onclick="decision(${x.id},'Approved')">✓ Approve</button><button class="action-btn danger" onclick="decision(${x.id},'Rejected')">× Reject</button></div></td></tr>`).join(""):`<tr><td colspan="6" style="text-align:center;color:#9aa1b2;padding:30px">🎉 No pending requests.</td></tr>`;
}
function decision(id,status){
 const x=leaves.find(a=>a.id===id);if(x){x.status=status;save();updateStats();renderAdmin();renderRecent();renderLeaves();renderUpcoming();showToast(`Leave request ${status.toLowerCase()}.`)}
}
function calcDays(){
 const a=$("fromDate").value,b=$("toDate").value;
 if(a&&b){const diff=Math.round((new Date(b)-new Date(a))/86400000)+1;$("leaveDays").value=diff>0?`${diff} day${diff>1?"s":""}`:"Invalid date range"}
}
$("fromDate").addEventListener("change",calcDays);$("toDate").addEventListener("change",calcDays);
$("leaveForm").addEventListener("submit",e=>{
 e.preventDefault();const a=$("fromDate").value,b=$("toDate").value;
 if(new Date(b)<new Date(a)){showToast("To date cannot be before From date.");return}
 const days=Math.round((new Date(b)-new Date(a))/86400000)+1;
 leaves.unshift({id:Date.now(),type:$("leaveType").value,from:a,to:b,days,applied:new Date().toISOString().slice(0,10),status:"Pending",reason:$("reason").value});
 save();e.target.reset();$("leaveDays").value="Select dates";updateStats();renderRecent();renderLeaves();renderAdmin();renderUpcoming();showToast("Leave application submitted successfully.");navigate("leaves");
});

function renderCalendar(){
 const first=new Date(currentYear,currentMonth,1),last=new Date(currentYear,currentMonth+1,0),prev=new Date(currentYear,currentMonth,0).getDate();
 $("calendarTitle").textContent=first.toLocaleDateString("en-US",{month:"long",year:"numeric"});
 let start=(first.getDay()+6)%7, html="";
 for(let i=start-1;i>=0;i--)html+=`<div class="day muted">${prev-i}</div>`;
 for(let d=1;d<=last.getDate();d++){
   const ds=`${currentYear}-${String(currentMonth+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
   const today=new Date();let cls=ds===today.toISOString().slice(0,10)?" today":"";
   let event="";
   leaves.forEach(x=>{if(ds>=x.from&&ds<=x.to)event=`<div class="event ${x.status.toLowerCase()}">${x.status}</div>`});
   html+=`<div class="day${cls}"><b>${d}</b>${event}</div>`;
 }
 const total=start+last.getDate(),remain=(7-total%7)%7;
 for(let d=1;d<=remain;d++)html+=`<div class="day muted">${d}</div>`;
 $("calendarDays").innerHTML=html;
}
function changeMonth(n){currentMonth+=n;if(currentMonth<0){currentMonth=11;currentYear--}if(currentMonth>11){currentMonth=0;currentYear++}renderCalendar()}
function renderUpcoming(){
 const upcoming=leaves.filter(x=>x.from>="2026-09-01").sort((a,b)=>a.from.localeCompare(b.from)).slice(0,5);
 $("upcomingLeaves").innerHTML=upcoming.length?upcoming.map(x=>`<div class="upcoming"><strong>${x.type}</strong> ${statusBadge(x.status)}<small>📅 ${fmt(x.from)} — ${fmt(x.to)} · ${x.days} day${x.days>1?"s":""}</small></div>`).join(""):`<p style="font-size:11px;color:#9aa1b2">No upcoming leaves.</p>`;
}

window.addEventListener("load",()=>{const u=sessionStorage.getItem("flmsUser");if(u){currentUser=u;startApp()}});
