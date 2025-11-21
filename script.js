/* ====== Movie Finder JS ======
   - Uses TMDB v3 API (search movie)
   - Responsive, modal details
   - includes simple debounce & trending on load
   - three.js background will be initialized here
*/

const API_KEY = 'e7ac4b370969875ed096d20707cc7124'; // <--- replace if you want a different key
const IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';

const el = selector => document.querySelector(selector);
const results = el('#results');
const searchInput = el('#searchInput');
const searchBtn = el('#searchBtn');
const yearFilter = el('#yearFilter');
const sortBy = el('#sortBy');

// modal
const modal = el('#modal');
const closeModal = el('#closeModal');
const modalPoster = el('#modalPoster');
const modalTitle = el('#modalTitle');
const modalOverview = el('#modalOverview');
const modalYear = el('#modalYear');
const modalVote = el('#modalVote');
const modalExtra = el('#modalExtra');

// debounce helper
function debounce(fn, wait=400){
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(()=> fn(...args), wait);
  }
}

// fetch helper
async function tmdbFetch(path, params = {}){
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  url.searchParams.set('api_key', API_KEY);
  Object.entries(params).forEach(([k,v])=> { if(v) url.searchParams.set(k,v) });
  const res = await fetch(url.toString());
  if(!res.ok) throw new Error('API error');
  return res.json();
}

// render a card
function createCard(movie){
  const div = document.createElement('div');
  div.className = 'card';
  const posterPath = movie.poster_path ? IMAGE_BASE + movie.poster_path : '';
  div.innerHTML = `
    <div class="poster"><img src="${posterPath || 'https://via.placeholder.com/500x750?text=No+Image'}" loading="lazy" alt="${escapeHtml(movie.title)}" /></div>
    <div class="content">
      <h3 class="title">${escapeHtml(movie.title)}</h3>
      <div class="meta"><span class="pill">${movie.vote_average ? movie.vote_average.toFixed(1) : '—'}</span> &nbsp; ${movie.release_date ? movie.release_date.slice(0,4) : 'Unknown'}</div>
      <p class="overview">${escapeHtml(movie.overview || 'No description available.')}</p>
    </div>
  `;
  div.addEventListener('click', ()=> showDetails(movie.id));
  return div;
}

function escapeHtml(s=''){ return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;') }

// show list
function showMovies(list){
  results.innerHTML = '';
  if(!list || list.length===0){
    results.innerHTML = `<div style="color:var(--muted);padding:24px;border-radius:10px;background:rgba(255,255,255,0.02)">No results. Try another search.</div>`;
    return;
  }
  const frag = document.createDocumentFragment();
  list.forEach(m => frag.appendChild(createCard(m)));
  results.appendChild(frag);
}

// details modal
async function showDetails(id){
  try{
    const data = await tmdbFetch(`movie/${id}`, {append_to_response: 'credits'});
    modalPoster.src = data.poster_path ? IMAGE_BASE + data.poster_path : '';
    modalTitle.textContent = data.title;
    modalOverview.textContent = data.overview || 'No description';
    modalYear.textContent = data.release_date ? data.release_date.slice(0,4) : '—';
    modalVote.textContent = data.vote_average ? data.vote_average.toFixed(1) : '—';
    // extra: genres & top 5 cast
    const genres = (data.genres || []).map(g=>g.name).join(', ');
    const cast = (data.credits?.cast || []).slice(0,6).map(c=>c.name + (c.character ? ` as ${c.character}` : '')).join('<br/>');
    modalExtra.innerHTML = `
      <p style="color:var(--muted)"><strong>Genres:</strong> ${genres || '—'}</p>
      <p style="color:var(--muted)"><strong>Cast:</strong><br/>${cast || '—'}</p>
    `;
    modal.classList.add('show');
    document.body.style.overflow='hidden';
  }catch(e){
    alert('Failed to load movie details');
    console.error(e);
  }
}
closeModal.addEventListener('click', ()=> { modal.classList.remove('show'); document.body.style.overflow='auto'; });

// search flow
async function doSearch(q){
  if(!q || q.trim().length < 1) {
    loadTrending();
    return;
  }
  try{
    const year = yearFilter.value || undefined;
    const response = await tmdbFetch('search/movie', {query: q, year, include_adult: false, language: 'en-US', page: 1});
    const resultsList = (response.results || []).sort((a,b)=>{
      if(sortBy.value === 'vote_average.desc') return (b.vote_average || 0) - (a.vote_average || 0);
      if(sortBy.value === 'release_date.desc') return (b.release_date || '').localeCompare(a.release_date || '');
      return (b.popularity || 0) - (a.popularity || 0);
    });
    showMovies(resultsList);
  }catch(e){
    console.error(e);
    results.innerHTML = `<div style="color:var(--muted)">Something went wrong with the API.</div>`;
  }
}

// trending loader for initial view
async function loadTrending(){
  try{
    const r = await tmdbFetch('movie/popular', {language:'en-US', page:1});
    showMovies(r.results || []);
  }catch(e){
    console.error(e);
  }
}

// populate years (for quick filter)
(function fillYears(){
  const now = new Date().getFullYear();
  for(let y = now; y >= 1950; y--){
    const opt = document.createElement('option');
    opt.value = y; opt.textContent = y;
    yearFilter.appendChild(opt);
  }
})();

searchBtn.addEventListener('click', ()=> debouncedSearch(searchInput.value.trim()));
searchInput.addEventListener('keydown', (e)=> { if(e.key === 'Enter') debouncedSearch(searchInput.value.trim()); });

const debouncedSearch = debounce((q)=> doSearch(q), 350);

// initial
loadTrending();

/* --- small helper: escape html already used above --- */

/* ===== three.js background (simple particle field) ===== */
function initThreeBg(){
  try{
    const container = document.getElementById('bg-canvas');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 2000);
    camera.position.z = 400;

    const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Points cloud
    const particles = 2200;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particles * 3);
    const colors = new Float32Array(particles * 3);
    for(let i=0;i<particles;i++){
      const i3 = i*3;
      positions[i3 + 0] = (Math.random() - 0.5) * 1800; // x
      positions[i3 + 1] = (Math.random() - 0.5) * 900;  // y
      positions[i3 + 2] = (Math.random() - 0.5) * 600;  // z
      const hue = 180 + Math.random() * 60; // cyan-blueish
      const col = new THREE.Color(`hsl(${hue} 90% 60%)`);
      colors[i3+0] = col.r; colors[i3+1] = col.g; colors[i3+2] = col.b;
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({size:2.6, vertexColors:true, transparent:true, opacity:0.9});
    const points = new THREE.Points(geometry, material);
    scene.add(points);

    // subtle orbit to make it alive
    let t = 0;
    function animate(){
      t += 0.0025;
      points.rotation.y = t * 0.2;
      points.rotation.x = Math.sin(t * 0.5) * 0.05;
      renderer.render(scene, camera);
      requestAnimationFrame(animate);
    }
    animate();

    window.addEventListener('resize', ()=> {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }catch(e){
    console.warn('Three.js failed to init', e);
  }
}
window.addEventListener('load', initThreeBg);
