// Gráficas del resumen, dibujadas con SVG. Cada una lleva su tabla.
import { element, number, svg } from './ui.js';

const WIDTH = 640;
const HEIGHT = 220;
const EDGE = { top: 12, right: 12, bottom: 26, left: 34 };

/** Tope redondo del eje, con cuatro pasos enteros. */
function getTop(max) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(
    (value) => value * 4 >= max,
  );
  return 4 * (step ?? Math.ceil(max / 4000) * 1000);
}

const dataTable = (titles, rows) =>
  element(
    'details',
    {},
    element('summary', { text: 'Ver en tabla' }),
    element(
      'table',
      { className: 'cifras' },
      element(
        'thead',
        {},
        element(
          'tr',
          {},
          titles.map((text) => element('th', { scope: 'col', text })),
        ),
      ),
      element(
        'tbody',
        {},
        rows.map((row) =>
          element(
            'tr',
            {},
            row.map((value) => element('td', { text: String(value) })),
          ),
        ),
      ),
    ),
  );

/**
 * Por día o por semana. `series` es `{ name, className, values }`: una se dibuja en columnas y dos, en
 * líneas. `labels` es el nombre de cada punto del tiempo.
 */
export function timeChart(title, labels, series) {
  const top = getTop(Math.max(1, ...series.flatMap(({ values }) => values)));
  const inner = { width: WIDTH - EDGE.left - EDGE.right, height: HEIGHT - EDGE.top - EDGE.bottom };
  const slot = inner.width / labels.length;
  const x = (index) => EDGE.left + slot * (index + 0.5);
  const y = (value) => EDGE.top + inner.height * (1 - value / top);
  const columns = series.length === 1;

  const grid = [0, 1, 2, 3, 4].map((step) => {
    const value = (top / 4) * step;
    return svg(
      'g',
      { class: 'eje' },
      svg('line', { x1: EDGE.left, x2: WIDTH - EDGE.right, y1: y(value), y2: y(value) }),
      svg('text', { x: EDGE.left - 8, y: y(value) + 4, 'text-anchor': 'end' }, number(value)),
    );
  });
  // Pocas fechas, para que no se monten.
  const every = Math.ceil(labels.length / 6);
  const ticks = labels.map((label, index) =>
    index % every === 0
      ? svg('text', { class: 'fecha', x: x(index), y: HEIGHT - 6, 'text-anchor': 'middle' }, label)
      : null,
  );
  const marks = columns
    ? series[0].values.map((value, index) => {
        if (!value) return null;
        const width = Math.min(24, Math.max(2, slot - 2));
        const [left, height] = [x(index) - width / 2, y(0) - y(value)];
        const round = Math.min(4, width / 2, height);
        return svg('path', {
          class: `relleno ${series[0].className}`,
          d: `M${left} ${y(0)}v${round - height}q0 ${-round} ${round} ${-round}h${width - 2 * round}q${round} 0 ${round} ${round}v${height - round}z`,
        });
      })
    : series.flatMap(({ className, values }) => [
        svg('path', {
          class: `linea-serie ${className}`,
          d: values.map((value, index) => `${index ? 'L' : 'M'}${x(index)} ${y(value)}`).join(''),
        }),
        svg('circle', {
          class: `punto ${className}`,
          cx: x(values.length - 1),
          cy: y(values.at(-1)),
          r: 5,
        }),
      ]);
  const cursor = svg('line', { class: 'cursor', y1: EDGE.top, y2: y(0), visibility: 'hidden' });
  const total = series.map(
    ({ name, values }) => `${name}: ${number(values.reduce((sum, value) => sum + value, 0))}`,
  );
  const chart = svg(
    'svg',
    {
      viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
      class: 'grafica',
      role: 'img',
      tabindex: '0',
      'aria-label': `${title}. ${total.join(', ')}`,
    },
    ...grid,
    ...ticks,
    cursor,
    ...marks,
  );

  const tooltip = element('div', { className: 'globo', hidden: true });
  const frame = element('div', { className: 'marco' }, chart, tooltip);
  let shown = -1;
  const show = (index) => {
    shown = Math.max(0, Math.min(labels.length - 1, index));
    cursor.setAttribute('x1', x(shown));
    cursor.setAttribute('x2', x(shown));
    cursor.setAttribute('visibility', 'visible');
    tooltip.replaceChildren(
      element('b', { text: labels[shown] }),
      ...series.map(({ name, className, values }) =>
        element(
          'span',
          { className: 'clave' },
          element('i', { className }),
          `${name}: ${number(values[shown])}`,
        ),
      ),
    );
    tooltip.hidden = false;
    const share = x(shown) / WIDTH;
    tooltip.style.left = `${share * 100}%`;
    tooltip.style.transform = `translateX(${share > 0.6 ? 'calc(-100% - 12px)' : '12px'})`;
  };
  const hide = () => {
    shown = -1;
    cursor.setAttribute('visibility', 'hidden');
    tooltip.hidden = true;
  };
  chart.addEventListener('pointermove', (event) => {
    const box = chart.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * WIDTH;
    show(Math.floor((position - EDGE.left) / slot));
  });
  chart.addEventListener('pointerleave', hide);
  chart.addEventListener('blur', hide);
  chart.addEventListener('keydown', (event) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    show(shown < 0 ? labels.length - 1 : shown + move);
  });

  return element(
    'section',
    { className: 'tarjeta' },
    element('h2', { text: title }),
    !columns &&
      element(
        'div',
        { className: 'leyenda' },
        series.map(({ name, className }) =>
          element('span', { className: 'clave' }, element('i', { className }), name),
        ),
      ),
    frame,
    dataTable(
      ['Fecha', ...series.map(({ name }) => name)],
      labels.map((label, index) => [label, ...series.map(({ values }) => number(values[index]))]),
    ),
  );
}

/** Barras horizontales con su valor. `items` es `[nombre, cantidad]`. */
export function barChart(title, items, empty) {
  const max = Math.max(...items.map(([, value]) => value), 1);
  const total = items.reduce((sum, [, value]) => sum + value, 0);
  return element(
    'section',
    { className: 'tarjeta' },
    element('h2', { text: title }),
    total === 0
      ? element('p', { className: 'suave', text: empty })
      : element(
          'ul',
          { className: 'barras' },
          [...items]
            .sort((a, b) => b[1] - a[1])
            .map(([name, value]) => {
              const bar = element('i');
              bar.style.width = `${(value / max) * 100}%`;
              return element(
                'li',
                { title: `${name}: ${number(value)} de ${number(total)}` },
                element('span', { text: name }),
                element('span', { className: 'riel' }, bar),
                element('b', { text: number(value) }),
              );
            }),
        ),
  );
}
