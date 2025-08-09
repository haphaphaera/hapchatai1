// Firebase config provided by user
const firebaseConfig = {
  apiKey: "AIzaSyDBwS9z9HXNgNOi0btFsE-MUAQYR-iyilo",
  authDomain: "continue-85620.firebaseapp.com",
  projectId: "continue-85620",
  storageBucket: "continue-85620.firebasestorage.app",
  messagingSenderId: "13999983044",
  appId: "1:13999983044:web:f99f222ea291441a397c91"
};

// Init firebase (compat)
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// UI refs
const loginBtn = document.getElementById('loginBtn');
const registerBtn = document.getElementById('registerBtn');
const logoutBtn = document.getElementById('logoutBtn');
const emailIn = document.getElementById('email');
const passIn = document.getElementById('password');

const startCamBtn = document.getElementById('startCamBtn');
const localVideo = document.getElementById('localVideo');
const remoteVideo = document.getElementById('remoteVideo');
const createCallBtn = document.getElementById('createCallBtn');
const joinCallBtn = document.getElementById('joinCallBtn');
const hangupBtn = document.getElementById('hangupBtn');
const callIdInput = document.getElementById('callIdInput');
const sendBtn = document.getElementById('sendBtn');
const messageInput = document.getElementById('messageInput');
const messagesEl = document.getElementById('messages');
const roomsList = document.getElementById('roomsList');
const createRoomBtn = document.getElementById('createRoomBtn');
const roomName = document.getElementById('roomName');

let localStream = null;
let pc = null;
let callDoc = null;
let localCandidatesCollection = null;
let remoteCandidatesCollection = null;
const servers = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

// Auth
registerBtn.onclick = async () => {
  const email = emailIn.value.trim(); const pass = passIn.value.trim();
  if(!email||!pass) return alert('Isi email & password');
  try{ await auth.createUserWithEmailAndPassword(email,pass); alert('Registrasi berhasil'); }
  catch(e){ alert('Register error: '+e.message); }
};

loginBtn.onclick = async ()=>{
  const email = emailIn.value.trim(); const pass = passIn.value.trim();
  if(!email||!pass) return alert('Isi email & password');
  try{ await auth.signInWithEmailAndPassword(email,pass); }
  catch(e){ alert('Login error: '+e.message); }
};

logoutBtn.onclick = async ()=>{ await auth.signOut(); location.reload(); };

auth.onAuthStateChanged(user => {
  if(user){
    document.querySelectorAll('#authBox input, #authBox button').forEach(n=>n.disabled=true);
    logoutBtn.classList.remove('hidden');
    loadMessages();
    loadRooms();
  } else {
    document.querySelectorAll('#authBox input, #authBox button').forEach(n=>n.disabled=false);
    logoutBtn.classList.add('hidden');
  }
});

// Chat
sendBtn.onclick = async ()=>{
  const txt = messageInput.value.trim(); if(!txt) return;
  const u = auth.currentUser;
  await db.collection('messages').add({ text:txt, uid:u.uid, email:u.email, createdAt:firebase.firestore.FieldValue.serverTimestamp() });
  messageInput.value='';
};
function loadMessages(){
  db.collection('messages').orderBy('createdAt').limit(200).onSnapshot(snap=>{
    messagesEl.innerHTML='';
    snap.forEach(doc=>{
      const m=doc.data();
      const div=document.createElement('div');
      div.className='message '+(auth.currentUser && m.uid===auth.currentUser.uid ? 'me':''); div.innerHTML=`<strong>${m.email.split('@')[0]}</strong><div>${escapeHtml(m.text)}</div>`;
      messagesEl.appendChild(div);
    });
    messagesEl.scrollTop = messagesEl.scrollHeight;
  });
}

// Rooms
createRoomBtn.onclick = async ()=>{
  const name = (roomName.value.trim()||('Room '+Date.now()));
  await db.collection('rooms').add({ name, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
  roomName.value='';
};
function loadRooms(){
  db.collection('rooms').orderBy('createdAt','desc').onSnapshot(snap=>{
    roomsList.innerHTML='';
    snap.forEach(doc=>{
      const r=doc.data();
      const el=document.createElement('div'); el.className='roomRow'; el.innerHTML=`<div>${escapeHtml(r.name)}</div><div><button class="btn" data-id="${doc.id}">Join</button></div>`;
      el.querySelector('button').onclick = ()=>{ alert('Joined room: '+r.name); };
      roomsList.appendChild(el);
    });
  });
}

// Camera
startCamBtn.onclick = async ()=>{
  if(!localStream){
    try{
      localStream = await navigator.mediaDevices.getUserMedia({ video:true, audio:true });
      localVideo.srcObject = localStream;
    } catch(e){ alert('Kamera/mic error: '+e.message); }
  } else {
    // toggle tracks
    const v = localStream.getVideoTracks()[0]; if(v) v.enabled=!v.enabled;
    const a = localStream.getAudioTracks()[0]; if(a) a.enabled=!a.enabled;
  }
};

// WebRTC via Firestore signaling
createCallBtn.onclick = async ()=>{
  if(!localStream){ alert('Start camera dulu'); return; }
  pc = new RTCPeerConnection(servers);
  bindLocalTracks();
  callDoc = db.collection('calls').doc();
  localCandidatesCollection = callDoc.collection('localCandidates');
  remoteCandidatesCollection = callDoc.collection('remoteCandidates');

  pc.onicecandidate = event=>{ if(event.candidate) localCandidatesCollection.add(event.candidate.toJSON()); };
  pc.ontrack = event=>{ remoteVideo.srcObject = event.streams[0]; document.getElementById('remoteLabel').textContent='Remote'; };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await callDoc.set({ offer:{ type: offer.type, sdp: offer.sdp }, createdAt: firebase.firestore.FieldValue.serverTimestamp(), owner: auth.currentUser.uid });

  callDoc.onSnapshot(snap=>{
    const data = snap.data();
    if(!pc.currentRemoteDescription && data && data.answer){ const ans = new RTCSessionDescription(data.answer); pc.setRemoteDescription(ans); }
  });

  remoteCandidatesCollection.onSnapshot(snap=>{
    snap.docChanges().forEach(change=>{ if(change.type==='added'){ const c = new RTCIceCandidate(change.doc.data()); pc.addIceCandidate(c); } });
  });

  callIdInput.value = callDoc.id;
  await navigator.clipboard.writeText(callDoc.id).catch(()=>{});
  alert('Call created and id copied: '+callDoc.id);
};

joinCallBtn.onclick = async ()=>{
  const id = callIdInput.value.trim(); if(!id) return alert('Masukkan Call ID'); if(!localStream) return alert('Start camera dulu');
  callDoc = db.collection('calls').doc(id);
  const data = (await callDoc.get()).data();
  if(!data || !data.offer) return alert('Call tidak ditemukan');

  pc = new RTCPeerConnection(servers);
  bindLocalTracks();
  localCandidatesCollection = callDoc.collection('remoteCandidates');
  remoteCandidatesCollection = callDoc.collection('localCandidates');

  pc.onicecandidate = event=>{ if(event.candidate) localCandidatesCollection.add(event.candidate.toJSON()); };
  pc.ontrack = event=>{ remoteVideo.srcObject = event.streams[0]; document.getElementById('remoteLabel').textContent='Remote'; };

  await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await callDoc.update({ answer:{ type: answer.type, sdp: answer.sdp } });

  const candCol = callDoc.collection('localCandidates');
  candCol.onSnapshot(snap=>{ snap.docChanges().forEach(change=>{ if(change.type==='added'){ const c=new RTCIceCandidate(change.doc.data()); pc.addIceCandidate(c); } }); });

  alert('Joined call: '+id);
};

hangupBtn.onclick = async ()=>{ await hangUp(); };

function bindLocalTracks(){ if(!localStream||!pc) return; localStream.getTracks().forEach(track=>pc.addTrack(track, localStream)); }

async function hangUp(){
  if(pc){ pc.getSenders().forEach(s=>{ try{ s.track && s.track.stop(); }catch(e){} }); pc.close(); pc=null; }
  if(callDoc){
    const lc = callDoc.collection('localCandidates'); const rc = callDoc.collection('remoteCandidates');
    await lc.get().then(s=>s.forEach(d=>d.ref.delete())).catch(()=>{});
    await rc.get().then(s=>s.forEach(d=>d.ref.delete())).catch(()=>{});
    await callDoc.delete().catch(()=>{});
    callDoc = null;
  }
  remoteVideo.srcObject = null;
  alert('Call ended');
}

// util
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
