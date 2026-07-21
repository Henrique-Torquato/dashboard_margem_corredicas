import dashboardData from './data.js';

// Utilitários de Formatação
const fmtMoney = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
const fmtMoney0 = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v);
const fmtPct = (v) => new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 2 }).format(v);
const fmtPP = (v) => `${v > 0 ? '+' : ''}${(v * 100).toFixed(2)} p.p.`;

const COLORS = { primary: '#00502F', primaryLight: '#0C6B3F', accent: '#FFF200', accentDark: '#C9A600', pos: '#0F6B3A', neg: '#B3261E', neutral: '#94A39B' };

const CAUSA_MAP = {
    'Precificação': { key: 'precificacao', label: 'Precificação' },
    'Desconto': { key: 'desconto', label: 'Desconto' },
    'Custo (CMV)': { key: 'custo', label: 'Custo (CMV)' },
    'Impostos': { key: 'impostos', label: 'Impostos' },
    'Sem fator negativo': { key: 'none', label: 'Sem fator negativo' },
};

function causaBadge(causa) {
    const c = CAUSA_MAP[causa] || { key: 'none', label: causa || '—' };
    return `<span class="causa-badge causa-${c.key}">${c.label}</span>`;
}

// Lógica de Delta (Cores Invertidas para Despesas)
function createBadge(deltaVal, isExpense = false, isPercent = false) {
    if (deltaVal === 0 || isNaN(deltaVal)) return `<span class="kpi-delta neutral">0.00</span>`;
    const sign = deltaVal > 0 ? '+' : '';
    const formatted = isPercent ? fmtPct(deltaVal) : fmtMoney(deltaVal);
    let cssClass = deltaVal > 0 ? 'pos' : 'neg';
    if (isExpense) cssClass = deltaVal > 0 ? 'neg' : 'pos'; // Aumento de CMV/Desconto é ruim
    return `<span class="kpi-delta ${cssClass}">${sign}${formatted}</span>`;
}

function periodoLabel(p) {
    const [ano, mes] = p.split('-');
    const nomes = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    return `${nomes[parseInt(mes, 10)]}/${ano.slice(2)}`;
}

function renderMainKPIs() {
    const { kpis_mensais, periodo_base, periodo_comp } = dashboardData;
    const dMai = kpis_mensais.find(d => `${d.mes}` === periodo_base.split('/')[0].replace(/^0/, '') && `${d.ano}` === periodo_base.split('/')[1]);
    const dJun = kpis_mensais.find(d => `${d.mes}` === periodo_comp.split('/')[0].replace(/^0/, '') && `${d.ano}` === periodo_comp.split('/')[1]);

    document.getElementById('header-subtitle').textContent = `Análise de Causa-Raiz | ${periodoLabel(dMai.periodo)}/${dMai.ano} vs. ${periodoLabel(dJun.periodo)}`;
    document.getElementById('bridge-title').textContent = `Por que a margem caiu de ${periodoLabel(dMai.periodo)} para ${periodoLabel(dJun.periodo)}?`;

    const metrics = [
        { title: 'Rec. Líquida', key: 'receita_liquida', exp: false, pct: false },
        { title: 'CMV Total', key: 'cmv', exp: true, pct: false },
        { title: 'Margem Bruta (R$)', key: 'margem_bruta_rs', exp: false, pct: false },
        { title: 'Margem Bruta (%)', key: 'margem_bruta_pct', exp: false, pct: true },
        { title: 'Desconto Comercial (%)', key: 'desconto_pct', exp: true, pct: true },
    ];

    const container = document.getElementById('dre-kpi-container');
    container.innerHTML = '';
    metrics.forEach(m => {
        const valMai = dMai[m.key] || 0;
        const valJun = dJun[m.key] || 0;
        let displayDelta = m.pct ? (valJun - valMai) : (valJun - valMai);

        container.innerHTML += `
            <div class="kpi-card">
                <div class="kpi-title">${m.title}</div>
                <div class="kpi-val">${m.pct ? fmtPct(valJun) : fmtMoney0(valJun)}</div>
                ${createBadge(displayDelta, m.exp, m.pct)} <span class="kpi-foot">${m.pct ? '' : 'vs Mai'}</span>
            </div>
        `;
    });

    return { dMai, dJun };
}

function renderSherlockUnitPanel(dMai, dJun) {
    const sherlock = document.getElementById('sherlock-container');
    const sherlockMetrics = [
        { title: 'Preço Tabela Médio/Un.', key: 'preco_tabela_un', exp: false },
        { title: 'Desconto Médio/Un.', key: 'desconto_medio_un', exp: true },
        { title: 'Custo (CMV) Médio/Un.', key: 'custo_medio_un', exp: true },
        { title: 'Margem Médio/Un.', key: 'margem_un', exp: false },
    ];

    sherlock.innerHTML = '';
    sherlockMetrics.forEach(m => {
        const valMai = dMai[m.key] || 0;
        const valJun = dJun[m.key] || 0;
        const deltaRS = valJun - valMai;

        sherlock.innerHTML += `
            <div class="kpi-card accent">
                <div class="kpi-title">${m.title}</div>
                <div class="kpi-val">${fmtMoney(valJun)}</div>
                ${createBadge(deltaRS, m.exp, false)} <span class="kpi-foot">/un vs. Mai</span>
            </div>
        `;
    });
}

function renderBridgeChart(canvasId, b, opts = {}) {
    const labelBase = opts.labelBase || 'Margem Mai';
    const labelFinal = opts.labelFinal || 'Margem Jun';
    const compact = !!opts.compact;
    const steps = [
        { label: labelBase, value: b.margem_base, type: 'total' },
        { label: 'Volume', value: b.efeito_volume, type: 'delta' },
        { label: 'Preço', value: b.efeito_preco, type: 'delta' },
        { label: 'Desconto', value: b.efeito_desconto, type: 'delta' },
        { label: 'Impostos', value: b.efeito_imposto, type: 'delta' },
        { label: 'Custo', value: b.efeito_custo, type: 'delta' },
        { label: labelFinal, value: b.margem_final, type: 'total' },
    ];

    let cursor = 0;
    const bars = [];
    const bgColors = [];
    const dataLabels = [];
    const cumulativeTrack = [];
    steps.forEach(s => {
        if (s.type === 'total') {
            bars.push([0, s.value]);
            bgColors.push(COLORS.primary);
            dataLabels.push(fmtMoney0(s.value));
            cursor = s.value;
            cumulativeTrack.push(s.value);
        } else {
            const from = cursor;
            const to = cursor + s.value;
            bars.push([Math.min(from, to), Math.max(from, to)]);
            bgColors.push(s.value >= 0 ? COLORS.pos : COLORS.neg);
            dataLabels.push(`${s.value >= 0 ? '+' : ''}${fmtMoney0(s.value)}`);
            cursor = to;
            cumulativeTrack.push(from, to);
        }
    });

    const dataMin = Math.min(...cumulativeTrack);
    const dataMax = Math.max(...cumulativeTrack);
    const padding = (dataMax - dataMin) * 0.18 || dataMax * 0.1;
    const axisMin = Math.max(0, Math.floor((dataMin - padding) / 10000) * 10000);
    const axisMax = Math.ceil((dataMax + padding) / 10000) * 10000;

    new Chart(document.getElementById(canvasId).getContext('2d'), {
        type: 'bar',
        data: {
            labels: steps.map(s => s.label),
            datasets: [{
                data: bars,
                backgroundColor: bgColors,
                borderRadius: 4,
                barPercentage: 0.62,
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            layout: { padding: { top: 20 } },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (ctx) => dataLabels[ctx.dataIndex]
                    }
                },
                datalabels: false,
            },
            scales: {
                y: { min: axisMin, max: axisMax, ticks: { callback: (v) => fmtMoney0(v), font: { size: compact ? 10 : 11 } }, grid: { color: '#EEF2EF' } },
                x: { grid: { display: false }, ticks: { font: { size: compact ? 10 : 11 } } }
            }
        },
        plugins: [{
            id: 'bridgeValueLabels',
            afterDatasetsDraw(chart) {
                const { ctx } = chart;
                const meta = chart.getDatasetMeta(0);
                ctx.save();
                ctx.font = `600 ${compact ? 10 : 11}px Inter, sans-serif`;
                ctx.fillStyle = '#16241C';
                ctx.textAlign = 'center';
                meta.data.forEach((bar, i) => {
                    ctx.fillText(dataLabels[i], bar.x, bar.y - 7);
                });
                ctx.restore();
            }
        }]
    });
}

function renderSegmentPanel(opts) {
    const { segmentos, nomeA, nomeB, classeA, classeB, kpiContainerId, chartTitleId1, chartTitleId2, chartCanvasId1, chartCanvasId2, descId, descBuilder } = opts;
    if (!segmentos) return null;
    const a = segmentos[nomeA];
    const b = segmentos[nomeB];
    if (!a || !b) return null;

    const container = document.getElementById(kpiContainerId);
    const buildCard = (nome, s, corClasse) => `
        <div class="kpi-card accent">
            <div class="kpi-title"><span class="segmento-tag ${corClasse}">${nome}</span> · ${s.qtd_skus} SKUs</div>
            <div class="kpi-val">${fmtMoney0(s.delta_margem_rs)}</div>
            <span class="kpi-foot">Δ Margem no período · ${s.participacao_no_delta_total_pct.toFixed(1)}% da queda total</span>
            <div style="margin-top:8px; display:flex; gap:6px; flex-wrap:wrap;">
                ${causaBadge(s.causa_principal)}
                <span class="causa-badge causa-none" style="background:var(--neutral-bg); color:var(--neutral-text);">${s.participacao_receita_comp_pct.toFixed(1)}% da receita</span>
            </div>
        </div>
    `;
    container.innerHTML = buildCard(nomeA, a, classeA) + buildCard(nomeB, b, classeB);

    document.getElementById(chartTitleId1).textContent = `${nomeA} — ${a.qtd_skus} SKUs (${a.participacao_receita_comp_pct.toFixed(1)}% da receita)`;
    document.getElementById(chartTitleId2).textContent = `${nomeB} — ${b.qtd_skus} SKUs (${b.participacao_receita_comp_pct.toFixed(1)}% da receita)`;

    renderBridgeChart(chartCanvasId1, a, { compact: true });
    renderBridgeChart(chartCanvasId2, b, { compact: true });

    const dominante = b.participacao_no_delta_total_pct > a.participacao_no_delta_total_pct ? { nome: nomeB, obj: b } : { nome: nomeA, obj: a };
    if (descId) {
        document.getElementById(descId).innerHTML = descBuilder(dominante);
    }
    return { a, b, dominante };
}

function renderShoppingPanel() {
    return renderSegmentPanel({
        segmentos: dashboardData.segmentos_shopping,
        nomeA: 'Shopping', nomeB: 'Não Shopping',
        classeA: 'segmento-shopping', classeB: 'segmento-nao-shopping',
        kpiContainerId: 'shopping-kpi-container',
        chartTitleId1: 'shopping-chart-title-1', chartTitleId2: 'shopping-chart-title-2',
        chartCanvasId1: 'bridgeChartShopping', chartCanvasId2: 'bridgeChartNaoShopping',
        descId: 'shopping-desc',
        descBuilder: (dom) => `Os SKUs marcados como <b>"produto_shopping"</b> têm preço ajustado para acompanhar a concorrência. Isolando o efeito: <b>${dom.nome}</b> responde por <b>${dom.obj.participacao_no_delta_total_pct.toFixed(1)}%</b> da queda total de margem, com causa principal em <b>${(CAUSA_MAP[dom.obj.causa_principal] || { label: dom.obj.causa_principal }).label}</b>. Atenção: os efeitos de cada segmento não somam linearmente ao bridge nacional — parte da diferença é mix de receita entre os dois grupos, não apenas variação de preço/custo dentro de cada um.`,
    });
}

function renderApitoPanel() {
    const overlap = dashboardData.campanha_apito_overlap;
    const overlapTxt = overlap && overlap.n_apito_total
        ? ` Dos ${overlap.n_apito_total} SKUs da campanha, ${overlap.n_apito_e_shopping} também estão marcados como "Shopping" — ou seja, boa parte do efeito de preço visto no painel Shopping vem justamente dessa campanha.`
        : '';
    return renderSegmentPanel({
        segmentos: dashboardData.campanha_apito,
        nomeA: 'Antes do Apito', nomeB: 'Demais SKUs',
        classeA: 'segmento-shopping', classeB: 'segmento-nao-shopping',
        kpiContainerId: 'apito-kpi-container',
        chartTitleId1: 'apito-chart-title-1', chartTitleId2: 'apito-chart-title-2',
        chartCanvasId1: 'bridgeChartApito', chartCanvasId2: 'bridgeChartApitoDemais',
        descId: 'apito-desc',
        descBuilder: (dom) => `Preço específico aplicado a 8 SKUs de corrediças (5091767, 5091768, 5091769, 5091770, 5091771, 5091772, 5055299, 5081050) na campanha "Antes do Apito". Isolando o efeito: <b>${dom.nome}</b> responde por <b>${dom.obj.participacao_no_delta_total_pct.toFixed(1)}%</b> da queda total de margem, com causa principal em <b>${(CAUSA_MAP[dom.obj.causa_principal] || { label: dom.obj.causa_principal }).label}</b>.${overlapTxt}`,
    });
}

function renderRecentePanel() {
    const { periodo_recente, dias_decorridos_recente, bridge_recente, projecao_recente, kpis_mensais, periodo_comp } = dashboardData;
    const section = document.getElementById('recente-panel');
    if (!periodo_recente || !bridge_recente) {
        section.style.display = 'none';
        return;
    }

    const [mesRecStr, anoRecStr] = periodo_recente.split('/');
    const dJun = kpis_mensais.find(d => `${d.mes}` === periodo_comp.split('/')[0].replace(/^0/, '') && `${d.ano}` === periodo_comp.split('/')[1]);
    const dRec = kpis_mensais.find(d => `${d.mes}` === mesRecStr.replace(/^0/, '') && `${d.ano}` === anoRecStr);
    const mesRecLabel = periodoLabel(dRec.periodo);
    const mesJunLabel = periodoLabel(dJun.periodo);

    document.getElementById('recente-title').textContent = `A margem em ${mesRecLabel} (parcial) já recuperou?`;
    document.getElementById('recente-desc').innerHTML = `Dados até <b>dia ${dias_decorridos_recente}</b> de ${mesRecLabel}. Comparações em <b>R$ absoluto</b> com ${mesJunLabel} (mês fechado) são enganosas por causa dos dias faltantes — por isso o indicador principal aqui é a <b>Margem %</b>, uma razão que não é distorcida por mês incompleto.`;

    const container = document.getElementById('recente-kpi-container');
    const metrics = [
        { title: 'Margem Bruta (%)', key: 'margem_bruta_pct', exp: false, pct: true },
        { title: 'Preço Tabela Médio/Un.', key: 'preco_tabela_un', exp: false, pct: false },
        { title: 'Desconto Médio/Un.', key: 'desconto_medio_un', exp: true, pct: false },
        { title: 'Custo (CMV) Médio/Un.', key: 'custo_medio_un', exp: true, pct: false },
    ];
    container.innerHTML = metrics.map(m => {
        const valJun = dJun[m.key] || 0;
        const valRec = dRec[m.key] || 0;
        const delta = valRec - valJun;
        return `
            <div class="kpi-card">
                <div class="kpi-title">${m.title}</div>
                <div class="kpi-val">${m.pct ? fmtPct(valRec) : fmtMoney(valRec)}</div>
                ${createBadge(delta, m.exp, m.pct)} <span class="kpi-foot">vs ${mesJunLabel}</span>
            </div>
        `;
    }).join('');

    if (projecao_recente) {
        container.innerHTML += `
            <div class="kpi-card accent">
                <div class="kpi-title">Projeção ${mesRecLabel} (ritmo atual)</div>
                <div class="kpi-val">${fmtMoney0(projecao_recente.margem_projetada_rs)}</div>
                <span class="kpi-foot">Margem Bruta projetada · ritmo dos ${projecao_recente.dias_decorridos} dias até completar ${projecao_recente.dias_no_mes}</span>
            </div>
        `;
    }

    renderBridgeChart('bridgeChartRecente', bridge_recente, { labelBase: `Margem ${mesJunLabel}`, labelFinal: `Margem ${mesRecLabel} (parcial)` });

    const diasNoMes = projecao_recente ? projecao_recente.dias_no_mes : '?';
    document.getElementById('recente-caveat').innerHTML = `<b>Atenção:</b> o "Volume" no gráfico acima reflete majoritariamente o mês estar incompleto (${dias_decorridos_recente} de ${diasNoMes} dias corridos), não uma queda real de demanda. Os demais efeitos (Preço, Desconto, Impostos, Custo) são comparáveis normalmente, pois são taxas médias por unidade.`;

    const tbody = document.querySelector('#recente-segmentos-table tbody');
    const linhas = [];
    const addLinhas = (corte, obj) => {
        if (!obj) return;
        Object.entries(obj).forEach(([nome, s]) => linhas.push({ corte, nome, s }));
    };
    addLinhas('Shopping', dashboardData.segmentos_shopping_recente);
    addLinhas('Campanha Apito', dashboardData.campanha_apito_recente);

    tbody.innerHTML = linhas.map(l => `
        <tr>
            <td>${l.corte}</td>
            <td><strong>${l.nome}</strong></td>
            <td>${createBadge(l.s.delta_margem_rs, false, false)}</td>
            <td>${l.s.participacao_no_delta_total_pct.toFixed(1)}%</td>
            <td>${causaBadge(l.s.causa_principal)}</td>
        </tr>
    `).join('');
}

function renderConclusion() {
    const b = dashboardData.bridge_nacional;
    const deltaTotal = b.margem_final - b.margem_base;
    const effects = [
        { label: 'Preço de Tabela', value: b.efeito_preco, note: 'preço médio praticado antes do desconto' },
        { label: 'Desconto Comercial', value: b.efeito_desconto, note: 'percentual de desconto concedido' },
        { label: 'Custo (CMV)', value: b.efeito_custo, note: 'custo unitário do produto' },
        { label: 'Impostos', value: b.efeito_imposto, note: 'carga tributária efetiva' },
        { label: 'Volume/Mix', value: b.efeito_volume, note: 'quantidade e mix de SKUs vendidos' },
    ];
    const piorEfeito = [...effects].sort((a, b2) => a.value - b2.value)[0];
    const melhorEfeito = [...effects].sort((a, b2) => b2.value - a.value)[0];

    const ofensores = dashboardData.ofensores_skus || [];
    const contagemCausas = ofensores.reduce((acc, s) => {
        acc[s.causa_principal] = (acc[s.causa_principal] || 0) + 1;
        return acc;
    }, {});
    const causaDominante = Object.entries(contagemCausas).sort((a, b2) => b2[1] - a[1])[0];

    const list = document.getElementById('conclusion-list');
    const items = [];

    items.push(`A Margem Bruta caiu <b>${fmtMoney0(Math.abs(deltaTotal))}</b> (${deltaTotal < 0 ? 'queda' : 'alta'}) de ${dashboardData.periodo_base} para ${dashboardData.periodo_comp}. O principal responsável foi <b>${piorEfeito.label}</b>, com impacto de <b>${fmtMoney0(piorEfeito.value)}</b> — relacionado a ${piorEfeito.note}.`);

    if (melhorEfeito.value > 0) {
        items.push(`Por outro lado, <b>${melhorEfeito.label}</b> contribuiu positivamente em <b>${fmtMoney0(melhorEfeito.value)}</b>, amortecendo parte da queda.`);
    }

    if (causaDominante) {
        const [causa, n] = causaDominante;
        items.push(`Entre os 15 SKUs que mais perderam margem percentual, <b>${n}</b> tiveram como causa principal <b>${(CAUSA_MAP[causa] || { label: causa }).label}</b> — reforçando que o problema é concentrado, não disperso.`);
    }

    const seg = dashboardData.segmentos_shopping;
    if (seg && seg['Shopping'] && seg['Não Shopping']) {
        const ns = seg['Não Shopping'];
        const sh = seg['Shopping'];
        const dominante = ns.participacao_no_delta_total_pct > sh.participacao_no_delta_total_pct ? ns : sh;
        const nomeDominante = dominante === ns ? 'Não Shopping' : 'Shopping';
        items.push(`Separando os itens com preço equalizado à concorrência (Shopping): <b>${nomeDominante}</b> concentra <b>${dominante.participacao_no_delta_total_pct.toFixed(1)}%</b> da queda total de margem, e sua causa principal é <b>${(CAUSA_MAP[dominante.causa_principal] || { label: dominante.causa_principal }).label}</b> — ver painel "Shopping vs. Não Shopping" abaixo.`);
    }

    const top1 = ofensores[0];
    if (top1) {
        items.push(`O SKU mais crítico foi <b>${top1.mat_cd_material} — ${top1.mat_ds_material}</b>, com queda de <b>${fmtPP(top1.delta_margem_pct)}</b> na margem, causada por <b>${(CAUSA_MAP[top1.causa_principal] || { label: top1.causa_principal }).label}</b>.`);
    }

    items.push(`Recomendação: ${piorEfeito.label === 'Preço de Tabela' ? 'revisar a tabela de preços e o alçada de negociação dos SKUs ofensores antes de agir sobre custo ou desconto.' : piorEfeito.label === 'Custo (CMV)' ? 'investigar a variação de custo junto ao fornecedor/compras dos SKUs ofensores — pode ser reposição de estoque a custo mais alto.' : piorEfeito.label === 'Desconto Comercial' ? 'auditar as condições comerciais e alçadas de desconto aplicadas nos SKUs ofensores.' : 'aprofundar a investigação no fator apontado como principal driver.'}`);

    list.innerHTML = items.map(i => `<li>${i}</li>`).join('');
}

function renderUfTable() {
    const { analise_uf } = dashboardData;
    const [mesComp] = dashboardData.periodo_comp.split('/');
    const [mesBase] = dashboardData.periodo_base.split('/');
    const mComp = parseInt(mesComp, 10);
    const mBase = parseInt(mesBase, 10);
    const tbody = document.querySelector('#uf-table tbody');
    tbody.innerHTML = '';

    analise_uf.forEach(uf => {
        tbody.innerHTML += `
            <tr>
                <td><strong>${uf.cen_sg_uf_centro}</strong></td>
                <td>${fmtMoney0(uf[`receita_liquida_${mComp}`])}</td>
                <td>${fmtPct(uf[`margem_pct_${mBase}`])}</td>
                <td>${fmtPct(uf[`margem_pct_${mComp}`])}</td>
                <td>${createBadge(uf.delta_margem_pct, false, true)}</td>
                <td>${causaBadge(uf.causa_principal)}</td>
            </tr>
        `;
    });
}

function renderSkuTable() {
    const { ofensores_skus } = dashboardData;
    const [mesComp] = dashboardData.periodo_comp.split('/');
    const [mesBase] = dashboardData.periodo_base.split('/');
    const mComp = parseInt(mesComp, 10);
    const mBase = parseInt(mesBase, 10);
    const tbody = document.querySelector('#sku-table tbody');
    tbody.innerHTML = '';

    ofensores_skus.forEach(sku => {
        const segClasse = sku.segmento === 'Shopping' ? 'segmento-shopping' : 'segmento-nao-shopping';
        tbody.innerHTML += `
            <tr>
                <td><strong>${sku.mat_cd_material}</strong></td>
                <td style="max-width: 220px; overflow: hidden; text-overflow: ellipsis;">${sku.mat_ds_material}</td>
                <td><span class="segmento-tag ${segClasse}">${sku.segmento}</span></td>
                <td>${fmtMoney0(sku[`receita_bruta_${mComp}`])}</td>
                <td>${fmtPct(sku[`margem_pct_${mBase}`])}</td>
                <td>${fmtPct(sku[`margem_pct_${mComp}`])}</td>
                <td>${createBadge(sku.delta_margem_pct, false, true)}</td>
                <td>${fmtMoney(sku[`preco_tabela_un_${mBase}`])}</td>
                <td>${fmtMoney(sku[`preco_tabela_un_${mComp}`])}</td>
                <td>${fmtMoney(sku[`custo_un_${mBase}`])}</td>
                <td>${fmtMoney(sku[`custo_un_${mComp}`])}</td>
                <td>${causaBadge(sku.causa_principal)}</td>
            </tr>
        `;
    });
}

function renderTrendChart() {
    const { kpis_mensais } = dashboardData;
    const data = [...kpis_mensais].sort((a, b) => a.ano - b.ano || a.mes - b.mes);

    new Chart(document.getElementById('trendChart').getContext('2d'), {
        type: 'line',
        data: {
            labels: data.map(d => periodoLabel(d.periodo)),
            datasets: [
                { label: 'Margem Bruta (%)', data: data.map(d => +(d.margem_bruta_pct * 100).toFixed(2)), borderColor: COLORS.primary, backgroundColor: COLORS.primary, tension: 0.35, yAxisID: 'y', pointRadius: 3, borderWidth: 2.5 },
                { label: 'Preço Tabela Un. (R$)', data: data.map(d => +d.preco_tabela_un.toFixed(2)), borderColor: COLORS.accentDark, backgroundColor: COLORS.accentDark, borderDash: [5, 4], tension: 0.35, yAxisID: 'y1', pointRadius: 2, borderWidth: 2 },
                { label: 'Custo Médio Un. (R$)', data: data.map(d => +d.custo_medio_un.toFixed(2)), borderColor: COLORS.neg, backgroundColor: COLORS.neg, borderDash: [2, 3], tension: 0.35, yAxisID: 'y1', pointRadius: 2, borderWidth: 2 },
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } },
            scales: {
                y: { type: 'linear', position: 'left', title: { display: true, text: 'Margem %' }, grid: { color: '#EEF2EF' } },
                y1: { type: 'linear', position: 'right', title: { display: true, text: 'R$ / Unidade' }, grid: { drawOnChartArea: false } }
            }
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const { dMai, dJun } = renderMainKPIs();
    renderSherlockUnitPanel(dMai, dJun);
    renderBridgeChart('bridgeChart', dashboardData.bridge_nacional);
    renderConclusion();
    renderShoppingPanel();
    renderApitoPanel();
    renderRecentePanel();
    renderUfTable();
    renderSkuTable();
    renderTrendChart();
});
