(() => {
  const $ = id => document.getElementById(id);
  const form = $('mpathy-form'), status = $('mpathy-status'), list = $('mpathy-entries'), badge = $('mpathy-badge');
  const submit = form.querySelector('button');
  const cfg = window.MPATHY_CONFIG || {};
  const icon = document.querySelector('.m-pathy');
  icon.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') {e.preventDefault(); icon.click();} });
  if (!cfg.url || !cfg.publishableKey || !window.supabase) {status.textContent='mPathy is not connected yet.'; return;}
  const db = window.supabase.createClient(cfg.url,cfg.publishableKey);
  let owner=false, limit=6, generation=0, busy=false;
  const msg = s => {status.textContent=s;};
  const el = (tag, text, cls) => {const n=document.createElement(tag); if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  async function refresh() {
    const g=++generation;
    const [entries,count,auth] = await Promise.all([
      db.from('mpathy_entries').select('id,nickname,thought,reply,created_at').order('created_at',{ascending:false}).order('id',{ascending:false}).range(0,limit-1),
      db.from('mpathy_entries').select('id',{count:'exact',head:true}).is('reply',null),
      db.rpc('mpathy_is_owner')
    ]);
    if(g!==generation)return;
    if(entries.error||count.error){msg('Unable to load entries. Please try again.');return;}
    owner=auth.data===true;
    $('mpathy-login').hidden=owner; $('mpathy-logout').hidden=!owner;
    badge.hidden=!count.count;badge.textContent=String(Math.min(6,count.count||0));
    // Do not overwrite an owner draft during background refresh.
    if(list.querySelector('textarea') && [...list.querySelectorAll('textarea')].some(t=>t.value!==t.defaultValue))return;
    list.replaceChildren();
    for(const row of entries.data){
      const article=el('article',null,'mpathy-entry');article.append(el('strong',row.nickname||'Anonymous'),el('p',row.thought));
      if(row.reply){const response=el('div',null,'mpathy-response');response.append(el('strong','mSafrain'),el('p',row.reply));article.append(response);}else article.append(el('span','···','mpathy-pending'));
      if(owner){const input=el('textarea',null,'mpathy-reply-input');input.rows=3;input.maxLength=3000;input.placeholder='Reply…';input.setAttribute('aria-label','Reply');input.value=row.reply||'';input.defaultValue=input.value;
        const save=el('button','Reply');save.type='button';save.onclick=async()=>{if(!input.value.trim())return;save.disabled=true;const r=await db.from('mpathy_entries').update({reply:input.value.trim()}).eq('id',row.id).select('id');save.disabled=false;if(r.error||!r.data.length){msg('Reply could not be saved.');return;}input.defaultValue=input.value;msg('Reply saved.');await refresh();};
        const remove=el('button','Remove');remove.type='button';remove.onclick=async()=>{if(!confirm('Remove this public entry?'))return;const r=await db.from('mpathy_entries').delete().eq('id',row.id).select('id');if(r.error||!r.data.length){msg('Unable to remove entry.');return;}article.remove();await refresh();};article.append(input,save,remove);}
      list.append(article);
    }
    $('mpathy-more').hidden=entries.data.length<limit;
  }
  form.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;const thought=$('mpathy-thought').value.trim();if(!thought)return;busy=true;submit.disabled=true;try{const r=await db.rpc('mpathy_post',{p_nickname:$('mpathy-name').value.trim(),p_thought:thought});if(r.error){msg('Unable to post. Please wait and try again.');return;}form.reset();limit=6;msg('Posted.');await refresh();}finally{busy=false;submit.disabled=false;}});
  $('mpathy-login').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget;const r=await db.auth.signInWithPassword({email:f.elements[0].value,password:f.elements[1].value});f.elements[1].value='';if(r.error){msg('Sign-in failed.');return;}const a=await db.rpc('mpathy_is_owner');if(a.data!==true){await db.auth.signOut();msg('Owner access required.');return;}msg('Signed in.');await refresh();});
  $('mpathy-logout').onclick=async()=>{await db.auth.signOut();list.replaceChildren();msg('Signed out.');await refresh();};
  $('mpathy-more').onclick=()=>{limit+=6;refresh();};
  icon.addEventListener('click',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  submit.disabled=false;refresh();setInterval(()=>{if(!document.hidden)refresh();},30000);
})();
