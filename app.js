const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const state = { score: 742, income: 84250, expense: 56780, monthlyIncome: 84250, monthlyExpense: 56780, transactions: 3, negotiated: false, busy: false, safeEmi: 3200, days: 30, factors: [228,194,176,144], speechPlaying: false };
let offers = [
  {name:'Demo Bank A', mark:'A', kind:'Best fit', amount:20000, rate:'1.6%', fee:180, emi:2380, tenure:'9 months', best:true},
  {name:'Demo Bank B', mark:'B', kind:'Flexible', amount:18000, rate:'1.8%', fee:150, emi:2210, tenure:'9 months'},
  {name:'Demo Bank C', mark:'C', kind:'Quick access', amount:15000, rate:'2.1%', fee:99, emi:1985, tenure:'8 months'}
];
let historyRows = [];
let historyPage = 1;
const historyPageSize = 20;
let selectedOffer = -1;
const explanationLocales = {
  en: {
    lang:'en-IN', base:'en', kicker:'YOUR SCORE, EXPLAINED', title:'Good business habits add up.', label:'EXPLAIN IN', listen:'Listen', stop:'Stop',
    factors:['income consistency','repayment rhythm','cash-flow buffer','transaction activity'],
    body:(score,strongest,weakest,emi)=>`Your Cred Score is ${score} out of 900. Your strongest area is ${strongest}. ${weakest} has the most room to improve. ${emi>0?`A safe monthly instalment for you is about ${money(emi)} rupees.`:'A safe monthly instalment is not supported by the current simulated cash flow.'} Regular income and on-time repayments help strengthen your score.`,
    starting:'Starting speech…', fallback:'No matching voice is installed for this language. Your device will try its closest available voice.', finished:'Explanation finished.', stopped:'Speech stopped.', failed:'Speech could not start. Check that your device has speech output enabled.', missing:'A voice for this language is not available on this device. Add its speech voice in your device settings for native pronunciation.'
  },
  ta: {
    lang:'ta-IN', base:'ta', kicker:'உங்கள் மதிப்பெண் — விளக்கம்', title:'நல்ல வணிகப் பழக்கங்கள் மதிப்பெண்ணை உயர்த்தும்.', label:'விளக்கம்', listen:'கேளுங்கள்', stop:'நிறுத்து',
    factors:['வருமான ஒழுங்குத்தன்மை','தவணை செலுத்தும் ஒழுங்கு','பணப்புழக்க இருப்பு','பரிவர்த்தனைச் செயல்பாடு'],
    body:(score,strongest,weakest,emi)=>`உங்கள் Cred Score 900-க்கு ${score}. உங்கள் வலுவான அம்சம் ${strongest}. ${weakest} மேம்படுத்த அதிக வாய்ப்புள்ளது. ${emi>0?`உங்களுக்கான பாதுகாப்பான மாதத் தவணை சுமார் ${money(emi)} ரூபாய்.`:'தற்போதைய மாதிரி பணப்புழக்கத்தில் பாதுகாப்பான மாதத் தவணைக்கு இடமில்லை.'} வழக்கமான வருமானமும், தவணைகளைச் சரியான நேரத்தில் செலுத்துவதும் உங்கள் மதிப்பெண்ணை உயர்த்த உதவும்.`,
    starting:'குரல் விளக்கம் தொடங்குகிறது…', fallback:'இந்த மொழிக்கான குரல் சாதனத்தில் இல்லை. கிடைக்கும் மிக அருகிலான குரலை சாதனம் முயற்சிக்கும்.', finished:'விளக்கம் முடிந்தது.', stopped:'குரல் நிறுத்தப்பட்டது.', failed:'குரல் விளக்கத்தைத் தொடங்க முடியவில்லை. சாதனத்தின் ஒலி அமைப்பைச் சரிபார்க்கவும்.', missing:'இந்த சாதனத்தில் இந்த மொழிக்கான குரல் இல்லை. இயல்பான உச்சரிப்புக்கு சாதன அமைப்புகளில் அந்த மொழியின் குரலைச் சேர்க்கவும்.'
  },
  hi: {
    lang:'hi-IN', base:'hi', kicker:'आपका स्कोर, इसकी वजह', title:'अच्छी कारोबारी आदतें स्कोर बढ़ाती हैं।', label:'भाषा में समझें', listen:'सुनें', stop:'रोकें',
    factors:['आय की नियमितता','किस्त चुकाने की नियमितता','खर्च के बाद बची रकम','लेन-देन गतिविधि'],
    body:(score,strongest,weakest,emi)=>`आपका Cred Score 900 में से ${score} है। आपका सबसे मज़बूत पक्ष ${strongest} है। ${weakest} में सुधार की सबसे अधिक गुंजाइश है। ${emi>0?`आपकी सुरक्षित मासिक किस्त लगभग ${money(emi)} रुपये है।`:'मौजूदा सिम्युलेटेड नकदी प्रवाह सुरक्षित मासिक किस्त का समर्थन नहीं करता।'} नियमित आय और समय पर चुकाई गई किस्तें आपका स्कोर बेहतर बनाने में मदद करती हैं।`,
    starting:'आवाज़ में समझाया जा रहा है…', fallback:'इस भाषा की आवाज़ डिवाइस पर नहीं मिली। डिवाइस सबसे नज़दीकी उपलब्ध आवाज़ आज़माएगा।', finished:'व्याख्या पूरी हुई।', stopped:'आवाज़ रोक दी गई।', failed:'आवाज़ शुरू नहीं हो सकी। डिवाइस की ऑडियो सेटिंग जाँचें।', missing:'इस डिवाइस पर इस भाषा की आवाज़ उपलब्ध नहीं है। स्वाभाविक उच्चारण के लिए डिवाइस सेटिंग में इस भाषा की आवाज़ जोड़ें।'
  }
};
let speechVoices=[];
const profiles = {
  rishe:{name:'Rishe’s Corner Shop',segment:'Kirana shop',months:18,score:742,surplus:27470,emi:3200,risk:'Low · steady',note:'Consistent customer receipts and regular stock purchases in the simulated 90-day history.'},
  anil:{name:'Anil’s Fresh Cart',segment:'Produce vendor',months:11,score:681,surplus:19250,emi:2150,risk:'Moderate',note:'Regular market-day sales with some week-to-week variation in the simulated history.'},
  priya:{name:'Priya’s Auto Service',segment:'Local transport',months:26,score:713,surplus:24900,emi:2850,risk:'Low · steady',note:'Frequent service receipts and recurring operating costs in the simulated history.'},
  mohan:{name:'Mohan’s Tea Stall',segment:'Food vendor',months:8,score:628,surplus:14800,emi:1400,risk:'Moderate',note:'A shorter transaction history with steady daily receipts in this fictional profile.'}
};
let appNotifications=[];
let activeAgent='cashflow';
let agentReports={cashflow:null,risk:null};
let agentInputs={amount:18000,months:9};
let agentBusy=false;
try{appNotifications=JSON.parse(localStorage.getItem('trustnet-notifications')||'[]')}catch{}

function money(value){ return Math.round(value).toLocaleString('en-IN'); }
function currentExplanationLocale(){return explanationLocales[$('#explainLanguage')?.value]||explanationLocales.en;}
function renderScoreExplanation(){} // Score explanation now lives in the assistant, not a separate card.
function setSpeechStatus(message){const status=$('#speechStatus');status.textContent=message;status.hidden=!message;}
let speechRequest=0;
function refreshSpeechVoices(){if('speechSynthesis' in window)speechVoices=window.speechSynthesis.getVoices();}
function cancelScoreSpeech(message=''){
  speechRequest++;if('speechSynthesis' in window)window.speechSynthesis.cancel();state.speechPlaying=false;renderScoreExplanation();setSpeechStatus(message);
}
async function speakScoreExplanation(){
  const synth=window.speechSynthesis;const locale=currentExplanationLocale();
  if(!synth||!('SpeechSynthesisUtterance' in window)){setSpeechStatus(locale.failed);return;}
  if(state.speechPlaying||synth.speaking){cancelScoreSpeech(locale.stopped);return;}
  const request=++speechRequest;state.speechPlaying=true;renderScoreExplanation();setSpeechStatus(locale.starting);refreshSpeechVoices();
  if(!speechVoices.length)await new Promise(resolve=>{let finished=false;const done=()=>{if(finished)return;finished=true;clearTimeout(timer);synth.removeEventListener('voiceschanged',done);refreshSpeechVoices();resolve();};const timer=setTimeout(done,1500);synth.addEventListener('voiceschanged',done,{once:true});});
  if(request!==speechRequest)return;
  const language=locale.lang.toLowerCase();const voice=speechVoices.find(item=>item.lang.toLowerCase()===language)||speechVoices.find(item=>item.lang.toLowerCase().split('-')[0]===locale.base);
  if(!voice)setSpeechStatus(locale.fallback);
  const utterance=new SpeechSynthesisUtterance(`${$('#explainTitle').textContent} ${$('#scoreExplanation').textContent}`);utterance.lang=locale.lang;utterance.rate=.94;if(voice)utterance.voice=voice;
  utterance.onstart=()=>{if(request===speechRequest&&!voice)setSpeechStatus(locale.fallback);};
  utterance.onend=()=>{if(request===speechRequest){state.speechPlaying=false;renderScoreExplanation();setSpeechStatus(locale.finished);}};
  utterance.onerror=event=>{if(request===speechRequest){state.speechPlaying=false;renderScoreExplanation();setSpeechStatus(event.error==='voice-unavailable'?locale.missing:locale.failed);}};
  synth.cancel();synth.speak(utterance);
}
if('speechSynthesis' in window)window.speechSynthesis.addEventListener('voiceschanged',refreshSpeechVoices);
function renderBars(points=[]){
  const host=$('#bars');if(!host)return;
  if(!points.length){host.replaceChildren();return}
  const max=Math.max(1,...points.map(p=>Math.max(p.in,p.out)));
  host.innerHTML=points.map(p=>`<span class="bar-group" title="${p.date}: in ₹${money(p.in)}, out ₹${money(p.out)}"><i class="bar-in" style="height:${Math.max(2,p.in/max*100)}%"></i><i class="bar-out" style="height:${Math.max(2,p.out/max*100)}%"></i></span>`).join('');
  const labels=$('#chartDates');const indexes=[0,Math.floor((points.length-1)*.25),Math.floor((points.length-1)*.5),Math.floor((points.length-1)*.75),points.length-1];
  labels.innerHTML=[...new Set(indexes)].map(i=>`<span>${new Date(`${points[i].date}T12:00:00`).toLocaleDateString('en-IN',{day:'2-digit',month:'short'}).toUpperCase()}</span>`).join('');
}
function renderOffers(){
  if(!offers.length){$('#offerList').innerHTML='<div class="no-offers"><span class="section-kicker">NO SAFE MATCH YET</span><h3>Protect your cash-flow buffer.</h3><p>The simulated numbers do not support a positive safe monthly instalment right now. Add a customer sale or reduce the simulated expense total, then ask the agents to check again.</p></div>';return}
  $('#offerList').innerHTML=offers.map((o,i)=>`<article class="offer-card ${o.best?'best':''}">${o.best?'<span class="best-label">BEST MATCH</span>':''}<div class="lender-logo">${o.mark}</div><h3>${escapeHtml(o.name)}</h3><small>${escapeHtml(o.kind)}</small><div class="offer-amount"><b>₹${money(o.amount)}</b><span>illustrative loan</span></div><div class="offer-terms"><div><span>Monthly rate</span><b>${o.rate}</b></div><div><span>Estimated EMI</span><b>₹${money(o.emi)} / mo</b></div><div><span>One-time fee</span><b>₹${money(o.fee)}</b></div><div><span>Repayment</span><b>${escapeHtml(o.tenure)}</b></div>${state.negotiated?`<div><span>Agent result</span><b class="good">${i===0?'Fee waived':i===1?'Rate improved':'Amount aligned'}</b></div>`:''}</div><button class="offer-cta" data-offer="${i}">${o.decision==='selected'?'Selected in demo ✓':o.decision==='declined'?'Declined · view terms':o.decision==='not_selected'?'Not selected · view terms':'View offer details →'}</button></article>`).join('');
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function renderTransactions(rows){
  $('#txRows').innerHTML=rows.slice(0,6).map(transactionRow).join('');
}
function formatDate(value){const date=new Date(value);return Number.isNaN(date.getTime())?'Today':date.toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}
function transactionRow(t,i){return `<tr><td><span class="merchant-icon ${i%3===0?'tomato':i%3===1?'blue':'yellow'}">${t.kind==='in'?'🧾':'📦'}</span><span class="merchant">${escapeHtml(t.description)}<small>${escapeHtml(t.detail)}</small></span></td><td>${formatDate(t.created_at||t.date)}</td><td><span class="${t.kind==='in'?'type-in':'type-out'}">${t.kind==='in'?'Received':'Sent'}</span></td><td class="right ${t.kind==='in'?'amount-in':''}">${t.kind==='in'?'+':'−'}₹${money(t.amount)}</td></tr>`}
function hydrate(data){
  state.score=data.score;state.income=data.income;state.expense=data.expense;state.monthlyIncome=data.monthlyIncome;state.monthlyExpense=data.monthlyExpense;state.negotiated=data.negotiated;state.safeEmi=data.safeEmi;state.transactions=data.transactions.length;state.days=data.days||30;state.factors=Array.isArray(data.factors)?data.factors.map(Number):state.factors;
  offers=data.offers;$('#scoreValue').textContent=state.score;$('#incomeValue').textContent=money(state.income);$('#expenseValue').textContent=money(state.expense);
  $('#scoreRing').style.setProperty('--progress',`${Math.min(95,Math.round((state.score-300)/6))}%`);
  $$('.factor-main>b').forEach((el,i)=>{if(data.factors?.[i]!==undefined)el.textContent=`+${data.factors[i]}`});
  renderScoreExplanation();
  const selectedScore=$('.selected-row .queue-score');if(selectedScore)selectedScore.textContent=state.score;
  const selectedSurplus=$('.selected-row td:nth-child(3)');if(selectedSurplus)selectedSurplus.textContent=`₹${money(state.monthlyIncome-state.monthlyExpense)}`;
  const selectedEmi=$('.selected-row td:nth-child(4)');if(selectedEmi)selectedEmi.textContent=`₹${money(state.safeEmi)}`;
  $('#updatedTime').textContent='just now';renderTransactions(data.transactions);renderOffers();renderBars(data.chart);
  $('#surplusValue').textContent=`₹${money(data.surplus)}`;
  $('#pageDate').textContent=new Date().toLocaleDateString('en-IN',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}).toUpperCase();
  $('#profileUpdated').textContent='JUST NOW';
  const pill=$('#agentState');
  if(state.negotiated){pill.className=offers.length?'waiting-pill complete':'waiting-pill no-match';pill.innerHTML=offers.length?'<i></i> MATCH FOUND':'<i></i> NO SAFE MATCH';setAgentStep(0,'done',`₹${money(state.monthlyIncome-state.monthlyExpense)} simulated monthly surplus`,'DONE');setAgentStep(1,'done',`Safe instalment up to ₹${money(state.safeEmi)}/mo`,'DONE');setAgentStep(2,'done',offers.length?'Demo bank products compared':'No lender fit within this demo safe range','DONE');$('#negotiate').innerHTML=offers.length?'<span>✓</span> Negotiation complete':'<span>↻</span> Check again';$('#negotiateSecondary').textContent=offers.length?'Run negotiation again →':'Check offers again →'}
  else {pill.className='waiting-pill';pill.innerHTML='<i></i> READY';setAgentStep(0,'done',`₹${money(state.monthlyIncome-state.monthlyExpense)} average surplus · ₹${money(state.safeEmi)} safe EMI`,'DONE');setAgentStep(1,'','Waiting to review the profile','WAIT');setAgentStep(2,'','Waiting for bank product options','WAIT');$('#negotiate').innerHTML='<span>✳</span> Find a matching bank product';$('#negotiateSecondary').textContent='Run demo bank matching →'}
}
async function api(path,body,method){
  const response=await fetch(path,{method:method||(body===undefined?'GET':'POST'),headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json();if(!response.ok)throw new Error(data.error||'The local demo service returned an error.');return data;
}
async function loadState(){try{hydrate(await api('/api/state'))}catch(error){toast(`Could not connect to the local app: ${error.message}`)}}
async function loadPeriod(days){try{hydrate(await api(`/api/state?days=${days}`))}catch(error){toast(error.message)}}
async function showAllTransactions(){try{const data=await api('/api/transactions');historyRows=data.transactions;historyPage=1;$('#activitySearch').value='';$('#activityKind').value='all';renderHistory();$('#activityModal').classList.remove('hidden')}catch(error){toast(error.message)}}
function renderHistory(){
  const search=$('#activitySearch').value.trim().toLocaleLowerCase();const kind=$('#activityKind').value;
  const filtered=historyRows.filter(row=>(kind==='all'||row.kind===kind)&&(!search||row.description.toLocaleLowerCase().includes(search)||row.detail.toLocaleLowerCase().includes(search)));
  const pages=Math.max(1,Math.ceil(filtered.length/historyPageSize));historyPage=Math.min(historyPage,pages);
  const visible=filtered.slice((historyPage-1)*historyPageSize,historyPage*historyPageSize);
  $('#activityRows').innerHTML=visible.map(transactionRow).join('')||'<tr><td colspan="4" class="empty-table">No matching transactions.</td></tr>';
  $('#activityCount').textContent=`${filtered.length} entries · Page ${historyPage} of ${pages}`;$('#activityPrev').disabled=historyPage<=1;$('#activityNext').disabled=historyPage>=pages;
}
function showOffer(index){
  selectedOffer=index;const offer=offers[index];if(!offer)return;
  $('#offerModalTitle').textContent=offer.name;
  $('#offerDetails').innerHTML=`<p>${escapeHtml(offer.kind)} · fictional bank product</p><div class="detail-list"><div><span>Illustrative amount</span><b>₹${money(offer.amount)}</b></div><div><span>Monthly rate (illustrative)</span><b>${escapeHtml(offer.rate)}</b></div><div><span>Estimated monthly instalment</span><b>₹${money(offer.emi)}</b></div><div><span>One-time fee</span><b>₹${money(offer.fee)}</b></div><div><span>Repayment period</span><b>${escapeHtml(offer.tenure)}</b></div></div>`;
  const decided=['selected','declined','not_selected'].includes(offer.decision);$('#acceptOffer').disabled=offer.decision==='selected'||offer.decision==='not_selected';$('#declineOffer').disabled=decided;
  $('#acceptOffer').textContent=offer.decision==='selected'?'Selected in demo':offer.decision==='not_selected'?'Not selected':'Select in demo';$('#offerModal').classList.remove('hidden');
}
async function decideOffer(action){
  if(selectedOffer<0)return;
  try{hydrate(await api('/api/offer-action',{index:selectedOffer,action}));$('#offerModal').classList.add('hidden');const selected=offers[selectedOffer];recordNotification(action==='accept'?'Offer selected in demo':'Offer declined in demo',`${selected.name}: your choice was saved on this device.`);toast(action==='accept'?'Demo selection saved. No loan application was sent.':'Demo offer marked as declined.')}catch(error){toast(error.message)}
}
function showProfile(key){
  const base=borrowerProfiles.find(p=>p.id===key)||profiles[key];if(!base)return;
  const profile=key==='rishe'?{...base,score:state.score,surplus:state.monthlyIncome-state.monthlyExpense,emi:state.safeEmi}:base;
  $('#profileModalTitle').textContent=profile.name;$('#profileDetails').innerHTML=`<p>${escapeHtml(profile.segment)} · ${profile.months} months of simulated business history</p><div class="detail-list"><div><span>Cred Score</span><b>${profile.score} / 900</b></div><div><span>Estimated monthly surplus</span><b>₹${money(profile.surplus)}</b></div><div><span>Illustrative safe instalment</span><b>₹${money(profile.emi)}/mo</b></div><div><span>Demo risk summary</span><b>${escapeHtml(profile.risk)}</b></div></div><div class="modal-note">${escapeHtml(profile.note||'Fictional profile in this local workspace.')} Sample profile only. It is not a real borrower or lending recommendation.</div>`;$('#profileModal').classList.remove('hidden');
}
let borrowerProfiles=[];let editingProfileId=null;
function initials(name){return name.trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'CB'}
function segmentKey(segment){const s=segment.toLowerCase();return s.includes('kirana')?'kirana':s.includes('produce')?'produce':s.includes('transport')||s.includes('auto')?'transport':s.includes('food')||s.includes('tea')?'food':'other'}
function renderProfileQueue(){
  const filter=$('#segmentFilter').value;const visible=borrowerProfiles.filter(p=>filter==='all'||segmentKey(p.segment)===filter);
  $('#queueRows').innerHTML=visible.map((p,i)=>`<tr class="${p.id==='rishe'?'selected-row':''}" data-segment="${segmentKey(p.segment)}" data-profile="${escapeHtml(p.id)}"><td><span class="queue-avatar q${i%4+1}">${escapeHtml(initials(p.name))}</span><span class="merchant">${escapeHtml(p.name)}<small>${escapeHtml(p.segment)} · simulated ${p.months} mo.</small></span></td><td><b class="queue-score">${p.score}</b><small>Demo estimate</small></td><td>₹${money(p.surplus)}</td><td>₹${money(p.emi)}</td><td><span class="${p.risk.toLowerCase().includes('low')?'risk-low':'risk-mid'}">${escapeHtml(p.risk.toUpperCase())}</span></td><td class="profile-row-actions"><button class="queue-action" data-profile-view="${escapeHtml(p.id)}">View</button><button class="queue-action" data-profile-edit="${escapeHtml(p.id)}">Edit</button><button class="queue-action danger" data-profile-delete="${escapeHtml(p.id)}" ${p.id==='rishe'?'disabled title="Active profile is protected"':''}>Delete</button></td></tr>`).join('')||'<tr><td colspan="6" class="empty-table">No profiles match this business type.</td></tr>';
  const segments=[...new Set(borrowerProfiles.map(p=>p.segment))];$('#segmentFilter').innerHTML='<option value="all">All segments</option>'+segments.map(s=>`<option value="${escapeHtml(segmentKey(s))}">${escapeHtml(s)}</option>`).join('');$('#segmentFilter').value=filter==='all'||segments.some(s=>segmentKey(s)===filter)?filter:'all';
}
async function loadProfiles(){try{borrowerProfiles=(await api('/api/profiles')).profiles;renderProfileQueue()}catch(error){toast(`Profiles could not load: ${error.message}`)}}
function openProfileForm(profile=null){editingProfileId=profile?.id||null;$('#profileEditTitle').textContent=profile?'Edit business profile.':'Add a business profile.';$('#profileName').value=profile?.name||'';$('#profileSegment').value=profile?.segment||'';$('#profileMonths').value=profile?.months||6;$('#profileFormHint').textContent=profile?.id==='rishe'?'This is the active demo profile. Its financial values are generated from the simulated ledger.':'New profiles are fictional and start as not assessed.';$('#profileEditModal').classList.remove('hidden');$('#profileName').focus()}
async function deleteProfile(id){const profile=borrowerProfiles.find(p=>p.id===id);if(!profile||id==='rishe')return;if(!confirm(`Delete ${profile.name} from this simulated workspace?`))return;try{await api(`/api/profiles/${encodeURIComponent(id)}`,undefined,'DELETE');await loadProfiles();toast('Profile deleted from this device.')}catch(error){toast(error.message)}}
function addChatMessage(text,role,language='en',speakable=true){const message=document.createElement('div');message.className=`chat-message ${role}`;message.lang=language==='ta'?'ta-IN':language==='hi'?'hi-IN':'en-IN';message.dataset.language=language;const body=document.createElement('div');body.className='chat-message-text';body.textContent=text;message.append(body);if(role==='assistant'&&speakable){const listen=document.createElement('button');listen.className='chat-speak';listen.type='button';listen.textContent='▶ Listen';listen.addEventListener('click',()=>{if(activeChatButton===listen){stopChatSpeech();$('#chatVoiceStatus').textContent='Speech stopped';return}speakChat(body.textContent,message.dataset.language,listen)});message.append(listen)}$('#chatMessages').append(message);$('#chatMessages').scrollTop=$('#chatMessages').scrollHeight;return message}
let activeChatUtterance=null;let activeChatButton=null;
function stopChatSpeech(){if('speechSynthesis'in window)window.speechSynthesis.cancel();if(activeChatButton)activeChatButton.textContent='▶ Listen';activeChatUtterance=null;activeChatButton=null;$('#chatStopAudio').hidden=true}
function speakChat(text,language,button){if(!('speechSynthesis'in window)){ $('#chatVoiceStatus').textContent='Speech output is unavailable in this browser.';return}stopChatSpeech();const synth=window.speechSynthesis;const locale={en:'en-IN',ta:'ta-IN',hi:'hi-IN'}[language];const base=language;const voices=synth.getVoices();if(!voices.length){$('#chatVoiceStatus').textContent='Device voices are not ready. Try again shortly.';return}const voice=voices.find(v=>v.lang.toLowerCase()===locale.toLowerCase())||voices.find(v=>v.lang.toLowerCase().split('-')[0]===base);if(!voice&&base!=='en'){$('#chatVoiceStatus').textContent=`This device has no ${base==='ta'?'Tamil':'Hindi'} speech voice installed.`;return}const utterance=new SpeechSynthesisUtterance(text);utterance.lang=locale;if(voice)utterance.voice=voice;utterance.rate=.92;activeChatUtterance=utterance;activeChatButton=button;button.textContent='■ Stop';$('#chatStopAudio').hidden=false;$('#chatVoiceStatus').textContent='Speaking…';utterance.onend=()=>{if(activeChatUtterance!==utterance)return;stopChatSpeech();$('#chatVoiceStatus').textContent='Choose another question or listen to the reply'};utterance.onerror=()=>{if(activeChatUtterance!==utterance)return;stopChatSpeech();$('#chatVoiceStatus').textContent='Speech could not start. Read the reply below.'};synth.speak(utterance)}
let latestChatTopic=null;let latestChatAnswer=null;let chatLanguageRequest=0;
const chatPromptSets={
 en:[['profile','Summarize profile'],['cashflow','Summarize cash flow'],['score','Explain my CredScore'],['patterns','Find unusual patterns'],['large','Show large transactions'],['recurring','Review recurring activity'],['improve','How can I improve?'],['offers','Summarize demo offers']],
 ta:[['profile','சுயவிவரச் சுருக்கம்'],['cashflow','பணப்புழக்கச் சுருக்கம்'],['score','என் CredScore விளக்கம்'],['patterns','வழக்கமற்ற முறைகளைக் கண்டறி'],['large','பெரிய பரிவர்த்தனைகளைக் காட்டு'],['recurring','மீண்டும் வரும் செலவுகளைப் பார்'],['improve','எப்படி மேம்படுத்தலாம்?'],['offers','மாதிரி சலுகைகளைச் சுருக்கு']],
 hi:[['profile','प्रोफ़ाइल का सारांश'],['cashflow','नकदी प्रवाह का सारांश'],['score','मेरा CredScore समझाएँ'],['patterns','असामान्य पैटर्न खोजें'],['large','बड़े लेन-देन दिखाएँ'],['recurring','बार-बार के लेन-देन देखें'],['improve','मैं कैसे सुधार करूँ?'],['offers','डेमो प्रस्तावों का सारांश']]
};
function renderChatQuestions(){const language=$('#chatLanguage').value;const labels={en:['Hello! I can explain the sample profile and look for patterns. Choose a question below to begin.','Choose a question to begin'],ta:['வணக்கம்! மாதிரி சுயவிவரத்தையும் பரிவர்த்தனை முறைகளையும் விளக்க முடியும். கீழே ஒரு கேள்வியைத் தேர்ந்தெடுக்கவும்.','ஒரு கேள்வியைத் தேர்ந்தெடுக்கவும்'],hi:['नमस्ते! मैं नमूना प्रोफ़ाइल और लेन-देन के पैटर्न समझा सकता हूँ। नीचे कोई सवाल चुनें।','नीचे कोई सवाल चुनें']}[language];if($('#chatMessages').children.length===1){$('#chatWelcome').textContent=labels[0];$('#chatWelcome').lang=language==='ta'?'ta-IN':language==='hi'?'hi-IN':'en-IN'}$('#chatVoiceStatus').textContent=labels[1];$('#chatQuestions').innerHTML=chatPromptSets[language].map(([topic,label])=>`<button type="button" class="chat-prompt" data-topic="${topic}">${label}</button>`).join('');$('#chatQuestions').querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>sendChatTopic(button.dataset.topic,button.textContent)))}
async function translateLatestChatAnswer(language){if(!latestChatTopic||!latestChatAnswer?.isConnected)return;const request=++chatLanguageRequest;const body=latestChatAnswer.querySelector('.chat-message-text');const button=latestChatAnswer.querySelector('.chat-speak');stopChatSpeech();$('#chatVoiceStatus').textContent=language==='ta'?'மொழிபெயர்க்கிறது…':language==='hi'?'अनुवाद हो रहा है…':'Translating the previous reply…';if(button)button.disabled=true;try{const result=await api('/api/guide',{topic:latestChatTopic,language});if(request!==chatLanguageRequest||$('#chatLanguage').value!==language)return;body.textContent=result.answer;latestChatAnswer.dataset.language=language;latestChatAnswer.lang=language==='ta'?'ta-IN':language==='hi'?'hi-IN':'en-IN';$('#chatVoiceStatus').textContent=language==='ta'?'மொழிபெயர்ப்பு முடிந்தது · பதிலைக் கேட்கலாம்':'Translation ready · listen to the updated reply';}catch(error){if(request===chatLanguageRequest)$('#chatVoiceStatus').textContent=`Could not translate the previous reply: ${error.message}`}finally{if(button)button.disabled=false}}
async function sendChatTopic(topic,label){if(state.chatBusy)return;state.chatBusy=true;const language=$('#chatLanguage').value;latestChatTopic=topic;latestChatAnswer=null;addChatMessage(label,'user',language,false);const waiting=addChatMessage(language==='ta'?'பார்க்கிறது…':language==='hi'?'जाँच रहा है…':'Checking the sample ledger…','assistant',language,false);$('#chatQuestions').querySelectorAll('button').forEach(button=>button.disabled=true);$('#chatVoiceStatus').textContent=language==='ta'?'மாதிரி பதிவுகளைப் பார்க்கிறது…':language==='hi'?'नमूना रिकॉर्ड देख रहा है…':'Checking sample records…';try{let responseLanguage=language;let result=await api('/api/guide',{topic,language:responseLanguage});while(responseLanguage!==$('#chatLanguage').value){responseLanguage=$('#chatLanguage').value;result=await api('/api/guide',{topic,language:responseLanguage})}waiting.remove();latestChatAnswer=addChatMessage(result.answer,'assistant',responseLanguage);$('#chatVoiceStatus').textContent=responseLanguage==='ta'?'பதிலை கேட்கலாம் அல்லது வேறு கேள்வியைத் தேர்ந்தெடுக்கலாம்':responseLanguage==='hi'?'जवाब सुनें या दूसरा सवाल चुनें':'Listen to the reply or choose another question';}catch(error){waiting.remove();addChatMessage(error.message,'assistant',$('#chatLanguage').value,false);$('#chatVoiceStatus').textContent='Choose another question to retry'}finally{state.chatBusy=false;$('#chatQuestions').querySelectorAll('button').forEach(button=>button.disabled=false)}}
function recordNotification(title,message){appNotifications.unshift({title,message,at:new Date().toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}),read:false});appNotifications=appNotifications.slice(0,25);try{localStorage.setItem('trustnet-notifications',JSON.stringify(appNotifications))}catch{}updateNotificationBadge()}
function updateNotificationBadge(){const unread=appNotifications.filter(n=>!n.read).length;$('#notifications').classList.toggle('has-unread',unread>0);$('#notifications').setAttribute('aria-label',unread?`Notifications, ${unread} unread`:'Notifications')}
function openNotifications(){const host=$('#notificationList');host.innerHTML=appNotifications.length?appNotifications.map(n=>`<div class="notification-item ${n.read?'read':''}"><i></i><div><b>${escapeHtml(n.title)}</b><p>${escapeHtml(n.message)}</p><small>${escapeHtml(n.at)}</small></div></div>`).join(''):'<div class="empty-state">No updates yet. Score changes and offer activity will appear here.</div>';$('#notificationModal').classList.remove('hidden')}
function setAgentStatus(label,phase=''){
  const status=$('#agentStatus');status.className=`waiting-pill${phase?` ${phase}`:''}`;status.innerHTML=`<i></i> ${label}`;
}
function renderCashflowAgent(report){
  const body=report?`<div id="agentReport"><div class="agent-report-grid"><div class="agent-stat"><span>Money in</span><b>₹${money(report.income)}</b><small>${report.days}-day simulated window</small></div><div class="agent-stat"><span>Money out</span><b>₹${money(report.expense)}</b><small>${report.expenseRatio}% of incoming sales</small></div><div class="agent-stat"><span>Net cash flow</span><b>₹${money(report.surplus)}</b><small>${report.surplus>=0?'Positive':'Below zero'} for this window</small></div><div class="agent-stat"><span>Income-active days</span><b>${report.incomeDays} / ${report.days}</b><small>${report.transactionCount} ledger entries reviewed</small></div></div><div class="agent-insights"><div class="agent-insight"><span>CASH-FLOW READ</span><b>${report.surplus>=0?'Buffer remains':'Expenses exceed income'}</b><p>${escapeHtml(report.bufferCopy)}</p></div><div class="agent-insight"><span>INCOME RHYTHM</span><b>${report.incomeDays} days with customer receipts</b><p>${escapeHtml(report.rhythmCopy)}</p></div></div><div class="agent-ledger"><div class="agent-ledger-heading"><span>RECENT SIMULATED ACTIVITY</span><span>LOCAL DEMO LEDGER</span></div>${report.recent.length?report.recent.map(row=>`<div class="agent-ledger-row"><span>${escapeHtml(row.description)}</span><small>${formatDate(row.created_at)}</small><b class="${row.kind==='out'?'out':''}">${row.kind==='in'?'+':'−'}₹${money(row.amount)}</b></div>`).join(''):'<div class="agent-ledger-row"><span>No transactions in this window</span></div>'}</div></div>`:'<div class="agent-empty">Run the analysis to read the current simulated transaction history, income pattern, and operating buffer.</div>';
  return `<div class="agent-toolbar"><span>SIMULATED LEDGER · LAST ${state.days} DAYS</span><button type="button" class="button button-dark" id="runAgent" ${agentBusy?'disabled':''}>${agentBusy?'Reading ledger…':'Refresh analysis'}</button></div>${body}`;
}
function renderRiskAgent(report){
  const body=report?renderRiskReport(report):'<div class="agent-empty">Enter a sample loan amount and repayment period, then assess the plan against the current simulated cash-flow limit.</div>';
  return `<div class="agent-scenario"><div class="agent-scenario-grid"><label for="agentLoanAmount">Sample loan amount (₹)<input id="agentLoanAmount" type="number" min="1000" max="100000" step="1000" value="${agentInputs.amount}" /></label><label for="agentTenure">Repayment period <span class="agent-range-label"><span>6 months</span><output id="agentTenureValue">${agentInputs.months} months</output><span>18 months</span></span><input id="agentTenure" type="range" min="6" max="18" step="1" value="${agentInputs.months}" /></label></div><button type="button" class="button button-dark" id="runAgent" ${agentBusy?'disabled':''}>${agentBusy?'Checking cash-flow…':'Assess repayment plan'}</button></div><div id="agentReport">${body}</div>`;
}
function renderRiskReport(report){
  const cls=report.safeEmi<=0?'warn':report.fits?(report.stressFits?'':'review'):'warn';
  const title=report.safeEmi<=0?'No positive demo limit right now':report.fits?'Plan fits the current demo limit':'Plan is above the current demo limit';
  const badge=report.safeEmi<=0?'REVIEW CASH FLOW':report.fits?(report.stressFits?'WITHIN LIMIT · STRESS CHECK PASSED':'WITHIN LIMIT · STRESS REVIEW'):'ABOVE SIMULATED LIMIT';
  return `<div class="agent-result ${cls}"><div class="agent-result-head"><b>${title}</b><span class="agent-risk-badge">${badge}</span></div><p>${escapeHtml(report.explanation)}</p><div class="agent-result-grid"><div><span>Estimated payment</span><b>₹${money(report.emi)} / mo</b></div><div><span>Current demo limit</span><b>₹${money(report.safeEmi)} / mo</b></div><div><span>10% expense-stress limit</span><b>₹${money(report.stressLimit)} / mo</b></div><div><span>Surplus after payment</span><b>₹${money(report.bufferAfter)} / mo</b></div></div><p>Estimate uses a fictional 1.8% monthly rate over ${report.months} months. It is an illustration, not an approval or recommendation.</p></div>`;
}
function renderAgentWorkspace(){
  const isCash=activeAgent==='cashflow';
  $('#agentTitle').textContent=isCash?'Cash-flow analyst':'Risk assessor';
  $('#agentDescription').textContent=isCash?'Review the simulated transaction ledger and cash-flow pattern.':'Try a repayment scenario against the profile’s simulated cash-flow limit.';
  $$('[data-agent-tab]').forEach(tab=>{const selected=tab.dataset.agentTab===activeAgent;tab.classList.toggle('active',selected);tab.setAttribute('aria-selected',String(selected))});
  $('#agentWorkspaceContent').innerHTML=isCash?renderCashflowAgent(agentReports.cashflow):renderRiskAgent(agentReports.risk);
  const runButton=$('#runAgent');if(runButton)runButton.addEventListener('click',runAgentAnalysis);
  if(agentBusy)setAgentStatus(isCash?'READING LEDGER':'CHECKING PLAN','running');
  else if(agentReports[activeAgent])setAgentStatus('ANALYSIS READY','complete');
  else setAgentStatus('READY');
}
function openAgent(kind){
  if(kind==='negotiator'){switchView('vendor');$('#negotiationPanel').scrollIntoView({behavior:'smooth',block:'center'});negotiate();return}
  activeAgent=kind;$('#agentModal').classList.remove('hidden');renderAgentWorkspace();runAgentAnalysis();
}
async function runAgentAnalysis(){
  if(agentBusy)return;
  const agent=activeAgent;
  if(agent==='risk'){
    const amountInput=$('#agentLoanAmount');const tenureInput=$('#agentTenure');
    if(amountInput)agentInputs.amount=Math.max(1000,Math.min(100000,Number(amountInput.value)||1000));
    if(tenureInput)agentInputs.months=Number(tenureInput.value)||9;
  }
  agentBusy=true;setAgentStatus(agent==='cashflow'?'READING LEDGER':'CHECKING PLAN','running');$('#agentWorkspaceContent').innerHTML='<div class="agent-loading"><i></i> Reading the latest simulated profile…</div>';
  try{
    const [fresh,ledger]=await Promise.all([api(`/api/state?days=${state.days}`),api('/api/transactions')]);hydrate(fresh);
    if(agent==='cashflow'){
      const cutoff=Date.now()-fresh.days*86400000;const rows=ledger.transactions.filter(row=>{const timestamp=new Date(row.created_at).getTime();return Number.isFinite(timestamp)&&timestamp>=cutoff}).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
      const incomeDays=new Set(rows.filter(row=>row.kind==='in').map(row=>String(row.created_at).slice(0,10))).size;
      const surplus=fresh.income-fresh.expense;const weekly=Math.round(surplus*7/fresh.days);const expenseRatio=fresh.income?Math.round(fresh.expense/fresh.income*100):0;
      agentReports.cashflow={days:fresh.days,income:fresh.income,expense:fresh.expense,surplus,incomeDays,transactionCount:rows.length,expenseRatio,bufferCopy:surplus>=0?`About ₹${money(Math.max(0,weekly))} remains per week at this window’s average pace. The demo suggests timing any planned payment after regular customer receipts.`:`Expenses are above receipts in this window. No positive operating buffer is visible in the simulated ledger yet.`,rhythmCopy:`Customer receipts appear on ${incomeDays} of ${fresh.days} calendar days in the selected window.`,recent:rows.slice(0,4)};
    }else{
      const monthlySurplus=fresh.monthlyIncome-fresh.monthlyExpense;const rate=.018;const months=agentInputs.months;const amount=agentInputs.amount;const factor=Math.pow(1+rate,months);const emi=Math.round(amount*rate*factor/(factor-1));const safeEmi=fresh.safeEmi;const stressLimit=Math.max(0,Math.min(3200,Math.floor((fresh.monthlyIncome-fresh.monthlyExpense*1.1)*.12)));const fits=safeEmi>0&&emi<=safeEmi;const stressFits=stressLimit>0&&emi<=stressLimit;
      const explanation=safeEmi<=0?`Current simulated monthly surplus is ₹${money(monthlySurplus)} and produces no positive installment limit. Try a smaller scenario later if the cash-flow picture changes.`:fits?(stressFits?`The estimated ₹${money(emi)} monthly payment is ₹${money(safeEmi-emi)} below the current demo limit and still fits a 10% expense-stress check.`:`The estimated payment is under the current demo limit, but it would exceed the limit if modeled expenses rose by 10%.`):`The estimated ₹${money(emi)} monthly payment is ₹${money(emi-safeEmi)} above the current simulated limit. This scenario does not fit the demo profile.`;
      agentReports.risk={amount,months,emi,safeEmi,stressLimit,bufferAfter:monthlySurplus-emi,fits,stressFits,explanation};
    }
    toast(agent==='cashflow'?'Cash-flow analysis refreshed from the simulated ledger.':'Repayment scenario recalculated with the latest profile.');
  }catch(error){agentReports[agent]=null;toast(`Agent could not refresh: ${error.message}`)}
  finally{agentBusy=false;renderAgentWorkspace();}
}function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2800)}
function updateScore(delta){
  state.score=Math.max(300,Math.min(850,state.score+delta));
  $('#scoreValue').textContent=state.score;
  $('#scoreRing').style.setProperty('--progress',`${Math.min(95,Math.round((state.score-300)/6))}%`);
  $('#scoreSummary').textContent=delta>0?'A new customer payment adds to your regular sales pattern. Your demo score has updated.':'A new business expense is reflected in your cash-flow picture. Your demo score has updated.';
  $('#updatedTime').textContent='a moment ago';
  const vals=[228,194,176,144]; vals[delta>0?3:2]+=Math.abs(delta)*2;
  $$('.factor-main>b').forEach((el,i)=>el.textContent=`+${vals[i]}`);
  toast(`New transaction added · Cred Score updated to ${state.score}`);
}
function addTransaction(){
  $('#transactionModal').classList.remove('hidden');$('#txnAmount').focus();
}
function setAgentStep(index,status,text,time){const item=$$('.timeline-item')[index];item.classList.remove('done','active');if(status)item.classList.add(status);item.querySelector('.timeline-icon').textContent=status==='done'?'✓':String(index+1);item.querySelector('small').textContent=text;item.querySelector('time').textContent=time;}
const wait=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));
async function negotiate(){
  if(state.busy)return;state.busy=true;state.negotiated=false;renderOffers();
  const button=$('#negotiate'),secondary=$('#negotiateSecondary');button.disabled=secondary.disabled=true;button.innerHTML='<span>◌</span> Agents are working…';
  const pill=$('#agentState');pill.className='waiting-pill running';pill.innerHTML='<i></i> WORKING';
  try{
    setAgentStep(0,'done',`₹${money(state.monthlyIncome-state.monthlyExpense)} simulated monthly surplus`,'DONE');
    setAgentStep(1,'active','Checking safe repayment range…','RUN');toast('Risk assessor is checking a safe monthly repayment range.');await wait(750);
    setAgentStep(1,'done',`Safe instalment up to ₹${money(state.safeEmi)}/mo`,'DONE');setAgentStep(2,'active','Comparing fictional bank products…','RUN');toast('Bank matcher is comparing illustrative product costs and repayment terms.');await wait(800);
    const result=await api('/api/negotiate',{days:state.days});hydrate(result.state);setAgentStep(2,'done',result.steps[2].result,'DONE');recordNotification('Bank product match found',result.steps[2].result);
    pill.className=offers.length?'waiting-pill complete':'waiting-pill no-match';pill.innerHTML=offers.length?'<i></i> MATCH FOUND':'<i></i> NO SAFE MATCH';button.innerHTML=offers.length?'<span>✓</span> Negotiation complete':'<span>↻</span> Check again';secondary.textContent=offers.length?'Run negotiation again →':'Check offers again →';
    if(offers.length)toast(`Best fit: ${offers[0].name} · ₹${money(offers[0].amount)} · estimated EMI ₹${money(offers[0].emi)}`);else toast(result.steps[2].result);
  }catch(error){toast(error.message);pill.className='waiting-pill';pill.innerHTML='<i></i> READY';button.innerHTML='<span>✳</span> Find a matching bank product'}
  button.disabled=secondary.disabled=false;state.busy=false;
}
function switchView(view){const lender=view==='lender';$('#vendorView').classList.toggle('hidden',lender);$('#lenderView').classList.toggle('hidden',!lender);$$('.nav-item').forEach(el=>el.classList.toggle('active',el.dataset.view===view));$('#crumb').textContent=lender?'Bank desk':'Borrower profile';window.scrollTo({top:0,behavior:'smooth'});}

renderOffers();
$$('.nav-item').forEach(button=>button.addEventListener('click',()=>switchView(button.dataset.view)));
$$('[data-agent-launch]').forEach(button=>button.addEventListener('click',()=>openAgent(button.dataset.agentLaunch)));
$$('[data-agent-tab]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.agentTab===activeAgent)return;activeAgent=button.dataset.agentTab;renderAgentWorkspace();runAgentAnalysis()}));
$('#agentWorkspaceContent').addEventListener('input',e=>{if(e.target.id==='agentLoanAmount'){agentInputs.amount=Math.max(1000,Math.min(100000,Number(e.target.value)||1000))}else if(e.target.id==='agentTenure'){agentInputs.months=Number(e.target.value)||9;$('#agentTenureValue').textContent=`${agentInputs.months} months`}else return;agentReports.risk=null;const report=$('#agentReport');if(report)report.innerHTML='<div class="agent-empty">Your scenario changed. Run the assessment again to refresh its result.</div>';setAgentStatus('SCENARIO CHANGED')});
$('#addTxn').addEventListener('click',addTransaction);$('#addTxnInline').addEventListener('click',addTransaction);
$('#transactionClose').addEventListener('click',()=>$('#transactionModal').classList.add('hidden'));
$('#transactionModal').addEventListener('click',e=>{if(e.target===$('#transactionModal'))$('#transactionModal').classList.add('hidden')});
$('#txnKind').addEventListener('change',e=>{$('#txnDescription').value=e.target.value==='in'?'New customer sale':'Stock replenishment'});
$('#transactionForm').addEventListener('submit',async e=>{
  e.preventDefault();const submit=e.currentTarget.querySelector('button[type="submit"]');submit.disabled=true;
  try{const kind=$('#txnKind').value;const data=await api('/api/transactions',{kind,amount:Number($('#txnAmount').value),description:$('#txnDescription').value,days:state.days});hydrate(data);$('#transactionModal').classList.add('hidden');$('#scoreSummary').textContent=kind==='in'?'A new simulated customer payment adds to your regular sales pattern. Your demo score has updated.':'A new simulated business expense is reflected in your cash-flow picture. Your demo score has updated.';recordNotification('New transaction added',`${kind==='in'?'Customer payment':'Business expense'} of ₹${money(Number($('#txnAmount').value))} saved. Cred Score is now ${state.score}.`);toast(`Transaction saved · demo Cred Score ${state.score}`)}catch(error){toast(error.message)}finally{submit.disabled=false}
});
$('#resetDemo').addEventListener('click',async()=>{if(!window.confirm('Reset the simulated CredBridge workspace to its starting data?'))return;try{$('#periodRange').value='30';hydrate(await api('/api/reset',{}));agentReports={cashflow:null,risk:null};agentInputs={amount:18000,months:9};recordNotification('Demo workspace reset','CredBridge is showing its original simulated profile again.');toast('Demo reset to its original simulated profile.')}catch(error){toast(error.message)}});
$$('[data-close]').forEach(button=>button.addEventListener('click',()=>document.getElementById(button.dataset.close).classList.add('hidden')));
$('#showWhy').addEventListener('click',()=>$('#whyModal').classList.remove('hidden'));
$$('.modal-backdrop').forEach(modal=>modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.add('hidden')}));
document.addEventListener('keydown',e=>{if(e.key==='Escape')$$('.modal-backdrop').forEach(modal=>modal.classList.add('hidden'))});
$('#negotiate').addEventListener('click',negotiate);$('#negotiateSecondary').addEventListener('click',negotiate);$('#switchAndNegotiate').addEventListener('click',()=>{switchView('vendor');setTimeout(()=>$('#negotiate').scrollIntoView({behavior:'smooth',block:'center'}),180)});
$('#noticeClose').addEventListener('click',()=>$('.notice').classList.add('hidden'));
$('#allTx').addEventListener('click',showAllTransactions);
$('#offerList').addEventListener('click',e=>{const button=e.target.closest('[data-offer]');if(button)showOffer(Number(button.dataset.offer))});
$('#acceptOffer').addEventListener('click',()=>decideOffer('accept'));$('#declineOffer').addEventListener('click',()=>decideOffer('decline'));
$('#periodRange').addEventListener('change',e=>loadPeriod(Number(e.target.value)));
$('#segmentFilter').addEventListener('change',renderProfileQueue);
$('#queueRows').addEventListener('click',e=>{const view=e.target.closest('[data-profile-view]');const edit=e.target.closest('[data-profile-edit]');const remove=e.target.closest('[data-profile-delete]');if(view)showProfile(view.dataset.profileView);if(edit)openProfileForm(borrowerProfiles.find(p=>p.id===edit.dataset.profileEdit));if(remove)deleteProfile(remove.dataset.profileDelete)});
$('#createProfile').addEventListener('click',()=>openProfileForm());
$('#profileForm').addEventListener('submit',async e=>{e.preventDefault();const button=e.currentTarget.querySelector('[type="submit"]');button.disabled=true;const data={name:$('#profileName').value.trim(),segment:$('#profileSegment').value.trim(),months:Number($('#profileMonths').value)};try{const profile=await api(editingProfileId?`/api/profiles/${encodeURIComponent(editingProfileId)}`:'/api/profiles',data,editingProfileId?'PUT':'POST');$('#profileEditModal').classList.add('hidden');if(editingProfileId==='rishe'){$('.page-heading h1').innerHTML='Good morning, Mr. Stark <span class="wave">✳</span>'}await loadProfiles();recordNotification(editingProfileId?'Profile updated':'Profile created',`${data.name} was saved in this local simulated workspace.`);toast(editingProfileId?'Profile changes saved.':'Profile added.')}catch(error){toast(error.message)}finally{button.disabled=false}});
$('#chatLauncher').addEventListener('click',()=>{const panel=$('#chatPanel');const open=panel.classList.contains('hidden');panel.classList.toggle('hidden',!open);panel.setAttribute('aria-hidden',String(!open));$('#chatLauncher').setAttribute('aria-expanded',String(open));if(open)$('#chatQuestions').querySelector('button')?.focus();else stopChatSpeech()});$('#chatClose').addEventListener('click',()=>{$('#chatPanel').classList.add('hidden');$('#chatPanel').setAttribute('aria-hidden','true');$('#chatLauncher').setAttribute('aria-expanded','false');stopChatSpeech()});$('#chatStopAudio').addEventListener('click',()=>{stopChatSpeech();$('#chatVoiceStatus').textContent='Speech stopped'});$('#chatLanguage').addEventListener('change',()=>{stopChatSpeech();renderChatQuestions();if(latestChatTopic&&!state.chatBusy)translateLatestChatAnswer($('#chatLanguage').value)});renderChatQuestions();document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('#chatPanel').classList.contains('hidden'))$('#chatClose').click()});
$('#activitySearch').addEventListener('input',()=>{historyPage=1;renderHistory()});$('#activityKind').addEventListener('change',()=>{historyPage=1;renderHistory()});
$('#activityPrev').addEventListener('click',()=>{historyPage=Math.max(1,historyPage-1);renderHistory()});$('#activityNext').addEventListener('click',()=>{historyPage++;renderHistory()});
$('#notifications').addEventListener('click',openNotifications);$('#clearNotifications').addEventListener('click',()=>{appNotifications=appNotifications.map(n=>({...n,read:true}));try{localStorage.setItem('trustnet-notifications',JSON.stringify(appNotifications))}catch{}updateNotificationBadge();openNotifications()});
updateNotificationBadge();
loadState();
loadProfiles();
