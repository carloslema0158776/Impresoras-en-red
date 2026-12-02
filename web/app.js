'use strict';
const $ = (selector) => document.querySelector(selector);
const nav = [...document.querySelectorAll('[data-view]')];
const views = ['simulador', 'comparacion', 'guia'];
let lastResult = null;
let lastComparison = null;
let busy = false;

function showView(name) {
  if (!views.includes(name)) name = 'simulador';
  for (const view of views) $(`#view-${view}`).hidden = view !== name;
  document.querySelectorAll('.nav-button').forEach(button => {
    const selected = button.dataset.view === name;
    button.classList.toggle('active', selected);
    if (selected) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
  window.scrollTo({top:0, behavior:'instant'});
}
nav.forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
$('.rail-brand').addEventListener('click', () => showView('simulador'));
window.addEventListener('hashchange', () => showView(location.hash.slice(1)));
showView(location.hash.slice(1));

const printer = $('#printer-drawing svg').cloneNode(true);
// Reutiliza la ilustración en los resultados sin duplicar identificadores SVG.
$('#result-art').append(printer);
$('#printer-drawing').remove();
const emptyArt = printer.cloneNode(true);
emptyArt.querySelectorAll('[id]').forEach(element => {
  const old = element.id;
  element.id = `empty-${old}`;
  emptyArt.querySelectorAll('[fill],[filter]').forEach(node => {
    for (const attr of ['fill', 'filter']) {
      if (node.getAttribute(attr) === `url(#${old})`) node.setAttribute(attr, `url(#empty-${old})`);
    }
  });
});
const emptyWrap = document.createElement('div');
emptyWrap.className = 'printer-art';
emptyWrap.append(emptyArt);
$('#empty-result').prepend(emptyWrap);

function feedback(message = '') {
  $('#feedback').textContent = message;
  $('#feedback').hidden = !message;
}

function values() {
  if (!$('#configuration').checkValidity()) {
    showView('simulador');
    $('#configuration').reportValidity();
    return null;
  }
  return {
    clientes: Number($('#clientes').value),
    impresoras: Number($('#impresoras').value),
    tipo: $('input[name="tipo"]:checked').value,
    sincronizado: $('#mutex').checked
  };
}

function markChange() {
  const mutex = $('#mutex').checked;
  $('#mode-hint').textContent = mutex
    ? 'Cada persona consulta y reserva sin que otra interrumpa ese paso.'
    : 'Sin protección: reproducimos una carrera haciendo que todos lean antes de reservar.';
  if (lastResult) $('#run-caption').textContent = 'Configuración modificada. Inicia otra prueba para actualizar estos resultados.';
}
$('#configuration').addEventListener('input', markChange);
document.querySelectorAll('[data-target]').forEach(button => {
  button.addEventListener('click', () => {
    const input = $(`#${button.dataset.target}`);
    const step = Number(button.dataset.step);
    const current = Number(input.value);
    input.value = Math.max(Number(input.min), Math.min(Number(input.max), (Number.isFinite(current) ? current : Number(input.min)) + step));
    markChange();
  });
});

function setBusy(value) {
  busy = value;
  $('#configuration').querySelectorAll('button,input').forEach(element => element.disabled = value);
  $('#compare-page').disabled = value;
  $('#run').innerHTML = value ? '<span class="loading-text">Ejecutando los hilos…</span>' : '<span aria-hidden="true">▶</span> Iniciar prueba';
  $('#result-content').setAttribute('aria-busy', String(value));
}

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function person(id) { return `Persona ${id.replace('S', '')}`; }
function stateElement(state, className = 'state-cell') {
  const container = node('div', undefined, className);
  if (typeof state === 'number') {
    container.textContent = `${state} ${state === 1 ? 'cupo libre' : 'cupos libres'}`;
  } else {
    for (const [id, assigned] of Object.entries(state)) {
      container.append(node('span', `${id}: ${assigned ? `${person(assigned)} (${assigned})` : 'libre'}`, 'state-line'));
    }
  }
  return container;
}

function renderResult(r, config) {
  lastResult = {r, config};
  $('#clientes').value = config.clientes;
  $('#impresoras').value = config.impresoras;
  document.querySelectorAll('input[name="tipo"]').forEach(input => input.checked = input.value === r.tipo);
  $('#mutex').checked = r.sincronizado;
  markChange();
  feedback();
  $('#empty-result').hidden = true;
  $('#result-content').hidden = false;
  const label = $('#result-label');
  label.hidden = false;
  label.textContent = r.tipo === 'entero' ? 'ENTERO' : 'DICCIONARIO';
  $('#run-caption').textContent = `${config.clientes} personas · ${config.impresoras} ${config.impresoras === 1 ? 'impresora' : 'impresoras'} · ${r.sincronizado ? 'protección activada' : 'sin protección'}`;
  const banner = $('#status-banner');
  banner.replaceChildren();
  banner.classList.toggle('danger', r.carrera);
  banner.append(node('span', r.carrera ? '!' : '✓', 'status-icon'));
  banner.append(node('span', r.carrera
    ? 'Reserva duplicada: hay más aceptaciones que reservas guardadas.'
    : '¡Todo en orden! Las reservas se registraron de forma consistente.'));
  const free = config.impresoras - r.ocupadas;
  const title = $('#resource-title');
  const description = $('#resource-description');
  if (r.tipo === 'entero') {
    title.textContent = `${free} ${free === 1 ? 'cupo disponible' : 'cupos disponibles'}`;
    description.textContent = 'El entero solo guarda la cantidad. No identifica qué impresora recibió cada solicitud.';
  } else if (config.impresoras === 1) {
    title.textContent = 'Impresora 1';
    const assigned = r.estado_final.P1;
    description.textContent = assigned ? `Reserva guardada: ${person(assigned)} (${assigned}).${r.carrera ? ' Otra aceptación quedó sobrescrita.' : ''}` : 'La impresora está disponible.';
  } else {
    title.textContent = `${r.ocupadas} ${r.ocupadas === 1 ? 'impresora reservada' : 'impresoras reservadas'}`;
    description.textContent = `${free} disponibles de ${config.impresoras}. El detalle por dispositivo está en el estado final.`;
  }
  const people = $('#people-list');
  people.replaceChildren();
  const ordered = [...r.eventos].sort((a,b) => Number(a.hilo.slice(1)) - Number(b.hilo.slice(1)));
  for (const e of ordered.slice(0,4)) {
    const row = node('div', undefined, 'person-row');
    const icon = node('span', undefined, 'person-icon');
    icon.innerHTML = '<svg aria-hidden="true"><use href="#icon-person"/></svg>';
    row.append(icon, node('span', `${person(e.hilo)} (${e.hilo})`, 'person-name'),
      node('span', e.aceptada ? 'Reserva aceptada' : 'Sin disponibilidad', `outcome${e.aceptada ? '' : ' rejected'}`));
    people.append(row);
  }
  if (ordered.length > 4) {
    const extra = ordered.length - 4;
    people.append(node('p', extra === 1 ? 'Y 1 persona más. Todas aparecen en el registro.' : `Y ${extra} personas más. Todas aparecen en el registro.`, 'people-more'));
  }
  const tbody = $('#trace-body');
  tbody.replaceChildren();
  for (const e of r.eventos) {
    const tr = node('tr');
    const id = node('td', person(e.hilo));
    id.append(node('span', `Hilo ${e.hilo}`, 'thread-id'));
    const before = node('td'); before.append(stateElement(e.antes));
    const result = node('td'); result.append(node('span', e.aceptada ? 'Aceptada' : 'Rechazada', `outcome${e.aceptada ? '' : ' rejected'}`));
    const after = node('td'); after.append(stateElement(e.despues));
    tr.append(id, before, result, after); tbody.append(tr);
  }
  $('#summary').textContent = `${r.aceptadas.length} ${r.aceptadas.length === 1 ? 'reserva aceptada' : 'reservas aceptadas'} · ${r.rechazadas.length} ${r.rechazadas.length === 1 ? 'rechazada' : 'rechazadas'} · ${free} ${free === 1 ? 'impresora libre' : 'impresoras libres'}`;
  $('#final-state').replaceChildren(stateElement(r.estado_final));
}

function renderComparison(data) {
  lastComparison = data;
  $('#comparison-caption').textContent = `${data.configuracion.clientes} personas y ${data.configuracion.impresoras} ${data.configuracion.impresoras === 1 ? 'impresora' : 'impresoras'} · resultados de la última comparación.`;
  const tbody = $('#comparison-body'); tbody.replaceChildren();
  data.resultados.forEach(r => {
    const tr = node('tr');
    tr.append(node('td', r.tipo === 'entero' ? 'Solo cantidad (entero)' : 'Detalle (diccionario)'),
      node('td', r.sincronizado ? 'Con mutex' : 'Sin mutex'), node('td', String(r.aceptadas.length)), node('td', String(r.ocupadas)));
    const coherence = node('td'); coherence.append(node('span', r.carrera ? 'Reserva duplicada' : 'Consistente', `outcome${r.carrera ? ' rejected' : ''}`));
    const detail = node('td'); const button = node('button', 'Ver hilos', 'detail-button');
    button.type = 'button'; button.setAttribute('aria-label', `Ver hilos de ${r.tipo} ${r.sincronizado ? 'con' : 'sin'} mutex`);
    button.addEventListener('click', () => { renderResult(r, data.configuracion); showView('simulador'); });
    detail.append(button); tr.append(coherence, detail); tbody.append(tr);
  });
}

async function run(comparar) {
  if (busy) return;
  const config = values();
  if (!config) { showView('simulador'); return; }
  feedback(); setBusy(true);
  try {
    const response = await fetch('/api/simular', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({...config, comparar})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'No se pudo completar la prueba.');
    if (comparar) { renderComparison(data); showView('comparacion'); }
    else { renderResult(data.resultados[0], data.configuracion); showView('simulador'); }
  } catch (error) {
    feedback(error instanceof TypeError || error instanceof SyntaxError
      ? 'No se pudo conectar con el simulador. Comprueba que servidor_web.py siga ejecutándose y vuelve a intentarlo.'
      : error.message);
  } finally { setBusy(false); }
}

$('#configuration').addEventListener('submit', event => { event.preventDefault(); run(false); });
$('#compare').addEventListener('click', () => run(true));
$('#compare-page').addEventListener('click', () => run(true));
