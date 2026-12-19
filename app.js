import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, collection, query, where, getDocs, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

// 1) Replace this object with your Firebase Web App config.
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getFirestore(app);
const $=id=>document.getElementById(id);
const authView=$("auth"), dashboard=$("dashboard"), msg=$("authMessage");
$("showLogin").onclick=()=>{ $("loginForm").hidden=false;$("registerForm").hidden=true;$("showLogin").classList.add("active");$("showRegister").classList.remove("active");msg.textContent=""; };
$("showRegister").onclick=()=>{ $("loginForm").hidden=true;$("registerForm").hidden=false;$("showRegister").classList.add("active");$("showLogin").classList.remove("active");msg.textContent=""; };
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();msg.textContent="Signing in…";try{await signInWithEmailAndPassword(auth,$("loginEmail").value,$("loginPassword").value);}catch(err){msg.textContent=err.message;}});
$("registerForm").addEventListener("submit",async e=>{e.preventDefault();msg.textContent="Creating account…";try{
 const cred=await createUserWithEmailAndPassword(auth,$("registerEmail").value,$("registerPassword").value);
 await setDoc(doc(db,"applications",cred.user.uid),{
  uid:cred.user.uid,fullName:$("fullName").value.trim(),churchName:$("churchName").value.trim(),
  churchAddress:$("churchAddress").value.trim(),phone:$("phone").value.trim(),email:$("registerEmail").value.trim(),
  status:"pending",createdAt:serverTimestamp()
 });
 msg.textContent="Registration submitted. Please wait for Super Admin approval.";
 await signOut(auth);
 }catch(err){msg.textContent=err.message;}});
$("logout").onclick=()=>signOut(auth);
onAuthStateChanged(auth,async user=>{
 if(!user){authView.hidden=false;dashboard.hidden=true;return;}
 authView.hidden=true;dashboard.hidden=false;
 try{
  const userSnap=await getDoc(doc(db,"users",user.uid));
  if(!userSnap.exists()){authView.hidden=false;dashboard.hidden=true;msg.textContent="Your registration is awaiting approval. Please sign out and try again after approval.";await signOut(auth);return;}
  const profile=userSnap.data();
  $("welcomeTitle").textContent=`Welcome to ${profile.churchName || "ChurchLive"}`;
  $("welcomeSub").textContent=`Signed in as ${profile.fullName || user.email} · ${profile.role}`;
  const adminSnap=await getDoc(doc(db,"admins",user.uid));
  if(adminSnap.exists()){ $("adminPanel").hidden=false; await loadApplications(); }
 }catch(err){msg.textContent=err.message;}
});
async function loadApplications(){
 const host=$("applications");host.textContent="Loading…";
 const q=query(collection(db,"applications"),where("status","==","pending"));
 const snap=await getDocs(q);host.innerHTML="";
 if(snap.empty){host.textContent="No pending applications.";return;}
 snap.forEach(s=>{
  const a=s.data(), card=document.createElement("div");card.className="application";
  const info=document.createElement("div"), title=document.createElement("strong"), detail=document.createElement("p"), contact=document.createElement("p");
  title.textContent=a.churchName;detail.textContent=`${a.fullName} · ${a.churchAddress}`;contact.textContent=`${a.email} · ${a.phone}`;
  info.append(title,detail,contact);const btn=document.createElement("button");btn.className="approve";btn.textContent="Approve";
  btn.onclick=async()=>{btn.disabled=true;try{
    const churchId=crypto.randomUUID();
    await setDoc(doc(db,"churches",churchId),{churchName:a.churchName,address:a.churchAddress,createdAt:serverTimestamp(),ownerUid:a.uid});
    await setDoc(doc(db,"users",a.uid),{uid:a.uid,fullName:a.fullName,email:a.email,churchId,churchName:a.churchName,role:"churchAdmin",status:"approved",createdAt:serverTimestamp()});
    await updateDoc(doc(db,"applications",a.uid),{status:"approved",churchId,approvedAt:serverTimestamp()});
    card.remove();if(!host.children.length)host.textContent="No pending applications.";
  }catch(err){alert(err.message);btn.disabled=false;}};
  card.append(info,btn);host.append(card);
 });
}