import dashboardData from './data.js';

// Utilitários de Formatação
const fmtMoney = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
const fmtMoney0 = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v);
const fmtPct = (v) => new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 2 }).format(v);
const fmtPP = (v) => `${v > 0 ? '+' : ''}${(v * 100).toFixed(2)} p.p.`;

const COLORS = { primary: '#00502F', primaryLight: '#0C6B3F', accent: '#FFF200', accentDark: '#C9A600', pos: '#0F6B3A', neg: '#B3261E', neutral: '#94A39B' };

const CAUSA_MAP = {
    'Preço Tabela (SAP)': { key: 'preco-tabela', label: 'Preço Tabela (SAP)' },
    'Divergência de Lançamento': { key: 'divergencia', label: 'Divergência de Lançamento' },
    'Desconto': { key: 'desconto', label: 'Desconto' },
    'Custo (CMV)': { key: 'custo', label: 'Custo (CMV)' },
    'Impostos': { key: 'impostos', label: 'Impostos' },
    'Sem fator negativo': { key: 'none', label: 'Sem fator negativo' },
    'Parou de vender no período': { key: 'parou', label: 'Parou de vender' },
    'Novo no período': { key: 'novo', label: 'Novo no período' },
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

function renderMainKPIs(modo) {
    const { kpis_mensais, periodo_base, periodo_comp } = dashboardData;
    const dMai = kpis_mensais.find(d => `${d.mes}` === periodo_base.split('/')[0].replace(/^0/, '') && `${d.ano}` === periodo_base.split('/')[1]);
    const dJun = kpis_mensais.find(d => `${d.mes}` === periodo_comp.split('/')[0].replace(/^0/, '') && `${d.ano}` === periodo_comp.split('/')[1]);

    document.getElementById('header-subtitle').textContent = `Análise de Causa-Raiz | ${periodoLabel(dMai.periodo)}/${dMai.ano} vs. ${periodoLabel(dJun.periodo)}`;
    document.getElementById('bridge-title').textContent = `Por que a margem caiu de ${periodoLabel(dMai.periodo)} para ${periodoLabel(dJun.periodo)}?`;

    const ehDia = modo === 'dia';
    const sufixo = ehDia ? '/Dia Útil' : '';
    const rodape = ehDia ? `vs Mai (${dMai.dias_uteis.toFixed(1)} → ${dJun.dias_uteis.toFixed(1)} dias úteis)` : 'vs Mai (total do período)';

    const metrics = [
        { title: `Rec. Líquida${sufixo}`, key: 'receita_liquida', exp: false, pct: false, diaUtil: true },
        { title: `CMV Total${sufixo}`, key: 'cmv', exp: true, pct: false, diaUtil: true },
        { title: `Margem Bruta${sufixo} (R$)`, key: 'margem_bruta_rs', exp: false, pct: false, diaUtil: true },
        { title: 'Margem Bruta (%)', key: 'margem_bruta_pct', exp: false, pct: true, diaUtil: false },
        { title: 'Desconto Comercial (%)', key: 'desconto_pct', exp: true, pct: true, diaUtil: false },
    ];

    const container = document.getElementById('dre-kpi-container');
    container.innerHTML = metrics.map(m => {
        const divisorMai = (m.diaUtil && ehDia) ? (dMai.dias_uteis || 1) : 1;
        const divisorJun = (m.diaUtil && ehDia) ? (dJun.dias_uteis || 1) : 1;
        const valMai = (dMai[m.key] || 0) / divisorMai;
        const valJun = (dJun[m.key] || 0) / divisorJun;
        const displayDelta = valJun - valMai;
        return `
            <div class="kpi-card">
                <div class="kpi-title">${m.title}</div>
                <div class="kpi-val">${m.pct ? fmtPct(valJun) : fmtMoney0(valJun)}</div>
                ${createBadge(displayDelta, m.exp, m.pct)} <span class="kpi-foot">${m.pct ? '' : (m.diaUtil ? rodape : 'vs Mai')}</span>
            </div>
        `;
    }).join('');

    return { dMai, dJun };
}

function renderSherlockUnitPanel(dMai, dJun) {
    const sherlock = document.getElementById('sherlock-container');
    const sherlockMetrics = [
        { title: 'Preço Tabela Médio/Un. (SAP)', key: 'preco_tabela_un', exp: false },
        { title: 'Divergência de Lançamento/Un.', key: 'divergencia_un', exp: false },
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

function renderBridgeChart(canvasId, bridgeNested, modo, opts = {}) {
    const b = bridgeNested[modo] || bridgeNested;
    const labelBase = opts.labelBase || 'Margem Mai';
    const labelFinal = opts.labelFinal || 'Margem Jun';
    const compact = !!opts.compact;
    const steps = [
        { label: labelBase, value: b.margem_base, type: 'total' },
        { label: 'Volume', value: b.efeito_volume, type: 'delta' },
        { label: 'Preço Tabela', value: b.efeito_preco_tabela, type: 'delta' },
        { label: 'Divergência', value: b.efeito_divergencia, type: 'delta' },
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
    const step = Math.max(1, Math.pow(10, Math.floor(Math.log10(Math.max(dataMax - dataMin, 1))) - 1));
    const axisMin = Math.max(0, Math.floor((dataMin - padding) / step) * step);
    const axisMax = Math.ceil((dataMax + padding) / step) * step;

    const existente = Chart.getChart(canvasId);
    if (existente) existente.destroy();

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

function renderSegmentPanel(opts, modo) {
    const { segmentos, nomeA, nomeB, classeA, classeB, kpiContainerId, chartTitleId1, chartTitleId2, chartCanvasId1, chartCanvasId2, descId, descBuilder } = opts;
    if (!segmentos) return null;
    const a = segmentos[nomeA];
    const b = segmentos[nomeB];
    if (!a || !b) return null;

    const container = document.getElementById(kpiContainerId);
    const buildCard = (nome, s, corClasse) => `
        <div class="kpi-card accent">
            <div class="kpi-title"><span class="segmento-tag ${corClasse}">${nome}</span> · ${s.qtd_skus} SKUs</div>
            <div class="kpi-val">${fmtMoney0(s[modo].delta_margem_rs)}</div>
            <span class="kpi-foot">Δ Margem no período · ${s[modo].participacao_no_delta_total_pct.toFixed(1)}% da queda total</span>
            <div style="margin-top:8px; display:flex; gap:6px; flex-wrap:wrap;">
                ${causaBadge(s.causa_principal)}
                <span class="causa-badge causa-none" style="background:var(--neutral-bg); color:var(--neutral-text);">${s.participacao_receita_comp_pct.toFixed(1)}% da receita</span>
            </div>
        </div>
    `;
    container.innerHTML = buildCard(nomeA, a, classeA) + buildCard(nomeB, b, classeB);

    document.getElementById(chartTitleId1).textContent = `${nomeA} — ${a.qtd_skus} SKUs (${a.participacao_receita_comp_pct.toFixed(1)}% da receita)`;
    document.getElementById(chartTitleId2).textContent = `${nomeB} — ${b.qtd_skus} SKUs (${b.participacao_receita_comp_pct.toFixed(1)}% da receita)`;

    renderBridgeChart(chartCanvasId1, a, modo, { compact: true });
    renderBridgeChart(chartCanvasId2, b, modo, { compact: true });

    const dominante = b[modo].participacao_no_delta_total_pct > a[modo].participacao_no_delta_total_pct ? { nome: nomeB, obj: b } : { nome: nomeA, obj: a };
    if (descId) {
        document.getElementById(descId).innerHTML = descBuilder(dominante);
    }
    return { a, b, dominante };
}

function renderShoppingPanel(modo) {
    return renderSegmentPanel({
        segmentos: dashboardData.segmentos_shopping,
        nomeA: 'Shopping', nomeB: 'Não Shopping',
        classeA: 'segmento-shopping', classeB: 'segmento-nao-shopping',
        kpiContainerId: 'shopping-kpi-container',
        chartTitleId1: 'shopping-chart-title-1', chartTitleId2: 'shopping-chart-title-2',
        chartCanvasId1: 'bridgeChartShopping', chartCanvasId2: 'bridgeChartNaoShopping',
        descId: 'shopping-desc',
        descBuilder: (dom) => `Os SKUs marcados como <b>"produto_shopping"</b> têm preço ajustado para acompanhar a concorrência. Isolando o efeito: <b>${dom.nome}</b> responde por <b>${dom.obj[modo].participacao_no_delta_total_pct.toFixed(1)}%</b> da queda total de margem, com causa principal em <b>${(CAUSA_MAP[dom.obj.causa_principal] || { label: dom.obj.causa_principal }).label}</b>. Atenção: os efeitos de cada segmento não somam linearmente ao bridge nacional — parte da diferença é mix de receita entre os dois grupos, não apenas variação de preço/custo dentro de cada um.`,
    }, modo);
}

function renderApitoPanel(modo) {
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
        descBuilder: (dom) => `Preço específico aplicado a 8 SKUs de corrediças (5091767, 5091768, 5091769, 5091770, 5091771, 5091772, 5055299, 5081050) na campanha "Antes do Apito". Isolando o efeito: <b>${dom.nome}</b> responde por <b>${dom.obj[modo].participacao_no_delta_total_pct.toFixed(1)}%</b> da queda total de margem, com causa principal em <b>${(CAUSA_MAP[dom.obj.causa_principal] || { label: dom.obj.causa_principal }).label}</b>.${overlapTxt}`,
    }, modo);
}

function renderRecomendacaoPanel() {
    const rec = dashboardData.recomendacao;
    const panel = document.getElementById('recomendacao-panel');
    if (!rec) {
        panel.style.display = 'none';
        return;
    }

    document.getElementById('recomendacao-title').textContent = `Suba ${fmtPct(rec.aumento_pct_sugerido)} o preço médio da cesta "${rec.segmento}"`;
    document.getElementById('recomendacao-desc').innerHTML = `O segmento <b>${rec.segmento}</b> (${rec.qtd_skus} SKUs — os únicos onde há liberdade real de preço, já que Shopping é equalizado à concorrência) está com margem de <b>${fmtPct(rec.margem_pct_atual)}</b>, abaixo dos <b>${fmtPct(rec.margem_pct_alvo)}</b> que tinha em ${dashboardData.periodo_base}. Mantendo desconto, imposto e custo no nível atual, um aumento médio de preço de tabela recupera essa margem.`;

    const grid = document.getElementById('recomendacao-grid');
    grid.innerHTML = `
        <div class="recomendacao-card" style="grid-column: span 1;">
            <div class="recomendacao-hero">+${fmtPct(rec.aumento_pct_sugerido)}</div>
            <div class="recomendacao-hero-label">Aumento médio sugerido no preço de tabela</div>
        </div>
        <div class="recomendacao-card">
            <div class="kpi-title">Preço Tabela Atual → Sugerido</div>
            <div class="kpi-val">${fmtMoney(rec.preco_tabela_un_atual)} → ${fmtMoney(rec.preco_tabela_un_sugerido)}</div>
            <span class="kpi-foot">por unidade</span>
        </div>
        <div class="recomendacao-card">
            <div class="kpi-title">Margem Estimada Adicional</div>
            <div class="kpi-val">${fmtMoney0(rec.margem_rs_adicional_estimada)}</div>
            <span class="kpi-foot">no volume de ${dashboardData.periodo_comp}, mantendo tudo mais igual</span>
        </div>
        <div class="recomendacao-card">
            <div class="kpi-title">Causa Provável em ${dashboardData.periodo_comp}</div>
            <div class="kpi-val" style="font-size: 16px;">${(CAUSA_MAP[rec.causa_principal_comp] || { label: rec.causa_principal_comp }).label}</div>
            <span class="kpi-foot">fator que mais pesou nesse segmento</span>
        </div>
    `;
}

function renderRoiApitoPanel() {
    const roi = dashboardData.roi_apito;
    const panel = document.getElementById('roi-apito-panel');
    if (!roi) {
        panel.style.display = 'none';
        return;
    }

    const { promocional: p, regular: r } = roi;
    const compensou = roi.margem_dia_maior_em === 'Promocional';

    document.getElementById('roi-apito-desc').innerHTML = `Compara a Margem R$ por dia de venda desses 8 SKUs nos <b>2 dias reais do evento (18-19/06/26)</b> vs. o <b>resto de junho/26</b> em preço regular — direto pelas faturas, já que 2 desses SKUs tiveram preço promocional pontual (parte do dia, por falta de estoque nos itens principais) que não ficou registrado na VKP2. ${compensou
        ? `<b>A promoção compensou</b>: gerou ${fmtPct(roi.diferenca_margem_dia_pct / 100)} mais margem por dia do que o resto do mês, puxada por um salto de volume.`
        : `<b>A promoção não compensou</b>: gerou ${fmtPct(Math.abs(roi.diferenca_margem_dia_pct) / 100)} menos margem por dia do que o resto do mês — o desconto dado não foi coberto pelo volume adicional.`}`;

    const compare = document.getElementById('roi-apito-compare');
    compare.innerHTML = `
        <div class="roi-card ${compensou ? 'winner' : ''}">
            <div class="roi-label">Campanha (18-19/06)</div>
            <div class="roi-val">${fmtMoney0(p.margem_dia)}</div>
            <div class="roi-sub">margem R$/dia · ${p.quantidade_dia.toFixed(0)} un/dia · ${p.dias_distintos.toFixed(0)} dias</div>
        </div>
        <div class="roi-vs">VS</div>
        <div class="roi-card ${!compensou ? 'winner' : ''}">
            <div class="roi-label">Resto de Junho/26</div>
            <div class="roi-val">${fmtMoney0(r.margem_dia)}</div>
            <div class="roi-sub">margem R$/dia · ${r.quantidade_dia.toFixed(0)} un/dia · ${r.dias_distintos.toFixed(0)} dias</div>
        </div>
    `;
}

function renderRecentePanel(modo) {
    const { periodo_recente, dias_decorridos_recente, bridge_recente, projecao_recente, kpis_mensais, periodo_comp } = dashboardData;
    const section = document.getElementById('recente-panel');
    if (!periodo_recente || !bridge_recente) {
        section.style.display = 'none';
        return;
    }

    const ehDia = modo === 'dia';
    const [mesRecStr, anoRecStr] = periodo_recente.split('/');
    const dJun = kpis_mensais.find(d => `${d.mes}` === periodo_comp.split('/')[0].replace(/^0/, '') && `${d.ano}` === periodo_comp.split('/')[1]);
    const dRec = kpis_mensais.find(d => `${d.mes}` === mesRecStr.replace(/^0/, '') && `${d.ano}` === anoRecStr);
    const mesRecLabel = periodoLabel(dRec.periodo);
    const mesJunLabel = periodoLabel(dJun.periodo);

    document.getElementById('recente-title').textContent = `A margem em ${mesRecLabel} (parcial) já recuperou?`;
    document.getElementById('recente-desc').innerHTML = ehDia
        ? `Dados até <b>dia ${dias_decorridos_recente}</b> de ${mesRecLabel}. Em vez de comparar R$ absoluto de um mês fechado com um mês parcial (o que distorce pela quantidade de dias), tudo abaixo está normalizado por <b>dia útil</b> — ${mesJunLabel} teve ${dJun.dias_uteis.toFixed(1)} dias úteis, ${mesRecLabel} teve ${dRec.dias_uteis.toFixed(1)} até agora. Assim dá pra comparar o ritmo real, não o calendário.`
        : `Dados até <b>dia ${dias_decorridos_recente}</b> de ${mesRecLabel}. <b>Atenção:</b> abaixo está em R$ total do período — como ${mesRecLabel} ainda não fechou, os totais não são diretamente comparáveis a ${mesJunLabel} (mês fechado). Troque pra "Média Dia Útil" no topo pra uma comparação justa.`;

    const container = document.getElementById('recente-kpi-container');
    const diaUtilMetrics = [
        { title: `Rec. Líquida${ehDia ? ' / Dia Útil' : ''}`, key: 'receita_liquida' },
        { title: `Margem Bruta${ehDia ? ' / Dia Útil' : ''} (R$)`, key: 'margem_bruta_rs' },
    ];
    let html = diaUtilMetrics.map(m => {
        const divJun = ehDia ? (dJun.dias_uteis || 1) : 1;
        const divRec = ehDia ? (dRec.dias_uteis || 1) : 1;
        const valJun = (dJun[m.key] || 0) / divJun;
        const valRec = (dRec[m.key] || 0) / divRec;
        return `
            <div class="kpi-card accent">
                <div class="kpi-title">${m.title}</div>
                <div class="kpi-val">${fmtMoney0(valRec)}</div>
                ${createBadge(valRec - valJun, false, false)} <span class="kpi-foot">vs ${mesJunLabel}</span>
            </div>
        `;
    }).join('');

    const metrics = [
        { title: 'Margem Bruta (%)', key: 'margem_bruta_pct', exp: false, pct: true },
        { title: 'Preço Tabela Médio/Un.', key: 'preco_tabela_un', exp: false, pct: false },
        { title: 'Desconto Médio/Un.', key: 'desconto_medio_un', exp: true, pct: false },
        { title: 'Custo (CMV) Médio/Un.', key: 'custo_medio_un', exp: true, pct: false },
    ];
    html += metrics.map(m => {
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
    container.innerHTML = html;

    if (projecao_recente && ehDia) {
        container.innerHTML += `
            <div class="kpi-card accent">
                <div class="kpi-title">Projeção ${mesRecLabel} (ritmo atual)</div>
                <div class="kpi-val">${fmtMoney0(projecao_recente.margem_projetada_rs)}</div>
                <span class="kpi-foot">Margem Bruta projetada · ritmo dos ${projecao_recente.dias_decorridos} dias até completar ${projecao_recente.dias_no_mes}</span>
            </div>
        `;
    }

    const labelBase = ehDia ? `${mesJunLabel}/dia útil` : `${mesJunLabel} (total)`;
    const labelFinal = ehDia ? `${mesRecLabel}/dia útil (parcial)` : `${mesRecLabel} (total, parcial)`;
    renderBridgeChart('bridgeChartRecente', bridge_recente, modo, { labelBase, labelFinal });

    const efeitoVolumeRecente = bridge_recente[modo].efeito_volume;
    document.getElementById('recente-caveat').innerHTML = ehDia
        ? `Como o gráfico já está em R$/dia útil, o "Volume" aqui <b>não</b> é mais um artefato do mês estar incompleto — é ritmo de venda de verdade. ${efeitoVolumeRecente < 0
            ? `Ele está negativo (${fmtMoney0(efeitoVolumeRecente)}/dia), ou seja, estamos vendendo <b>menos por dia útil</b> em ${mesRecLabel} do que em ${mesJunLabel}, e isso pesa na margem tanto quanto os fatores de preço/custo.`
            : `Ele está positivo (${fmtMoney0(efeitoVolumeRecente)}/dia), ou seja, o ritmo de vendas por dia útil melhorou.`}`
        : `<b>Atenção:</b> em R$ total, o "Volume" aqui (${fmtMoney0(efeitoVolumeRecente)}) reflete em boa parte o mês ainda não ter fechado — não é comparável a uma queda real de demanda. Use "Média Dia Útil" pra isolar o efeito de calendário.`;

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
            <td>${createBadge(l.s[modo].delta_margem_rs, false, false)}</td>
            <td>${l.s[modo].participacao_no_delta_total_pct.toFixed(1)}%</td>
            <td>${causaBadge(l.s.causa_principal)}</td>
        </tr>
    `).join('');
}

function renderConclusion(modo) {
    const b = dashboardData.bridge_nacional[modo];
    const sufixo = modo === 'dia' ? '/dia' : '';
    const deltaTotal = b.margem_final - b.margem_base;
    const effects = [
        { label: 'Preço Tabela (SAP)', value: b.efeito_preco_tabela, note: 'preço cadastrado no SAP (VKP2) para o item' },
        { label: 'Divergência de Lançamento', value: b.efeito_divergencia, note: 'diferença entre o que foi lançado no pedido e o preço de tabela SAP' },
        { label: 'Desconto Comercial', value: b.efeito_desconto, note: 'percentual de desconto concedido' },
        { label: 'Custo (CMV)', value: b.efeito_custo, note: 'custo unitário do produto' },
        { label: 'Impostos', value: b.efeito_imposto, note: 'carga tributária efetiva' },
        { label: 'Volume/Mix', value: b.efeito_volume, note: 'ritmo de venda por dia útil e mix de SKUs' },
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

    const tituloMetrica = modo === 'dia' ? 'A Margem Bruta por dia útil' : 'A Margem Bruta total do período';
    items.push(`${tituloMetrica} caiu de <b>${fmtMoney0(b.margem_base)}${sufixo}</b> para <b>${fmtMoney0(b.margem_final)}${sufixo}</b> (${deltaTotal < 0 ? 'queda' : 'alta'} de <b>${fmtMoney0(Math.abs(deltaTotal))}${sufixo}</b>) de ${dashboardData.periodo_base} para ${dashboardData.periodo_comp}. O principal responsável foi <b>${piorEfeito.label}</b>, com impacto de <b>${fmtMoney0(piorEfeito.value)}${sufixo}</b> — relacionado a ${piorEfeito.note}.`);

    if (melhorEfeito.value > 0) {
        items.push(`Por outro lado, <b>${melhorEfeito.label}</b> contribuiu positivamente em <b>${fmtMoney0(melhorEfeito.value)}${sufixo}</b>, amortecendo parte da queda.`);
    }

    if (causaDominante) {
        const [causa, n] = causaDominante;
        items.push(`Entre os 15 SKUs que mais perderam margem percentual, <b>${n}</b> tiveram como causa principal <b>${(CAUSA_MAP[causa] || { label: causa }).label}</b> — reforçando que o problema é concentrado, não disperso.`);
    }

    const seg = dashboardData.segmentos_shopping;
    if (seg && seg['Shopping'] && seg['Não Shopping']) {
        const ns = seg['Não Shopping'];
        const sh = seg['Shopping'];
        const dominante = ns[modo].participacao_no_delta_total_pct > sh[modo].participacao_no_delta_total_pct ? ns : sh;
        const nomeDominante = dominante === ns ? 'Não Shopping' : 'Shopping';
        items.push(`Separando os itens com preço equalizado à concorrência (Shopping): <b>${nomeDominante}</b> concentra <b>${dominante[modo].participacao_no_delta_total_pct.toFixed(1)}%</b> da queda total de margem, e sua causa principal é <b>${(CAUSA_MAP[dominante.causa_principal] || { label: dominante.causa_principal }).label}</b> — ver painel "Shopping vs. Não Shopping" abaixo.`);
    }

    const top1 = ofensores[0];
    if (top1) {
        items.push(`O SKU mais crítico foi <b>${top1.mat_cd_material} — ${top1.mat_ds_material}</b>, com queda de <b>${fmtPP(top1.delta_margem_pct)}</b> na margem, causada por <b>${(CAUSA_MAP[top1.causa_principal] || { label: top1.causa_principal }).label}</b>.`);
    }

    const recMap = {
        'Preço Tabela (SAP)': 'revisar a tabela de preços cadastrada no SAP e a alçada de negociação dos SKUs ofensores antes de agir sobre custo ou desconto — ver plano de ação abaixo.',
        'Divergência de Lançamento': 'auditar como os pedidos estão sendo lançados — o preço no pedido está saindo diferente do que está cadastrado no SAP.',
        'Custo (CMV)': 'investigar a variação de custo junto ao fornecedor/compras dos SKUs ofensores — pode ser reposição de estoque a custo mais alto.',
        'Desconto Comercial': 'auditar as condições comerciais e alçadas de desconto aplicadas nos SKUs ofensores.',
    };
    items.push(`Recomendação: ${recMap[piorEfeito.label] || 'aprofundar a investigação no fator apontado como principal driver.'}`);

    list.innerHTML = items.map(i => `<li>${i}</li>`).join('');
}

function renderUfTable() {
    const { analise_uf } = dashboardData;
    const tbody = document.querySelector('#uf-table tbody');
    tbody.innerHTML = '';

    analise_uf.forEach(uf => {
        tbody.innerHTML += `
            <tr>
                <td><strong>${uf.cen_sg_uf_centro}</strong></td>
                <td>${fmtMoney0(uf.receita_liquida_comp)}</td>
                <td>${fmtPct(uf.margem_pct_base)}</td>
                <td>${fmtPct(uf.margem_pct_comp)}</td>
                <td>${createBadge(uf.delta_margem_pct, false, true)}</td>
                <td>${causaBadge(uf.causa_principal)}</td>
            </tr>
        `;
    });
}

function renderSkuTable() {
    const { ofensores_skus } = dashboardData;
    const tbody = document.querySelector('#sku-table tbody');
    tbody.innerHTML = '';

    ofensores_skus.forEach(sku => {
        const segClasse = sku.segmento === 'Shopping' ? 'segmento-shopping' : 'segmento-nao-shopping';
        tbody.innerHTML += `
            <tr>
                <td><strong>${sku.mat_cd_material}</strong></td>
                <td style="max-width: 220px; overflow: hidden; text-overflow: ellipsis;">${sku.mat_ds_material}</td>
                <td><span class="segmento-tag ${segClasse}">${sku.segmento}</span></td>
                <td>${fmtMoney0(sku.receita_bruta_comp)}</td>
                <td>${fmtPct(sku.margem_pct_base)}</td>
                <td>${fmtPct(sku.margem_pct_comp)}</td>
                <td>${createBadge(sku.delta_margem_pct, false, true)}</td>
                <td>${fmtMoney(sku.preco_tabela_un_base)}</td>
                <td>${fmtMoney(sku.preco_tabela_un_comp)}</td>
                <td>${fmtMoney(sku.custo_un_base)}</td>
                <td>${fmtMoney(sku.custo_un_comp)}</td>
                <td>${causaBadge(sku.causa_principal)}</td>
            </tr>
        `;
    });
}

const AUDITORIA_CORES = ['#00502F', '#C9A600', '#B3261E', '#3730A3', '#0E7490', '#9A3412', '#6B21A8', '#0F6B3A'];
const AUDITORIA_METRICAS = {
    margem_pct: { label: 'Margem %', fmt: (v) => fmtPct(v) },
    preco_tabela_un: { label: 'Preço Tabela (R$/un)', fmt: (v) => fmtMoney(v) },
    custo_un: { label: 'Custo/Un (R$)', fmt: (v) => fmtMoney(v) },
    quantidade_vendida: { label: 'Quantidade Vendida', fmt: (v) => `${v.toFixed(0)} un` },
};

let auditoriaState = null;

function _unzipColunar(tabela) {
    if (!tabela || !tabela.colunas || !tabela.colunas.length) return [];
    const { colunas, linhas } = tabela;
    return linhas.map(linha => {
        const obj = {};
        colunas.forEach((c, i) => { obj[c] = linha[i]; });
        return obj;
    });
}

function _soma(rows, campo) {
    return rows.reduce((acc, r) => acc + (r[campo] || 0), 0);
}

// Loja "principal" de um conjunto de linhas (mesmo dia, já filtradas pela UF ativa):
// a de maior volume vendido; empate prioriza o centro 1001 (regra pra SP).
function _escolherLojaPrincipal(rows) {
    if (!rows.length) return null;
    let maxQtd = -Infinity;
    rows.forEach(r => { if (r.quantidade_vendida > maxQtd) maxQtd = r.quantidade_vendida; });
    const candidatos = rows.filter(r => r.quantidade_vendida === maxQtd);
    return candidatos.find(r => r.centro === '1001') || candidatos[0];
}

function _agregarPeriodo(rows) {
    const receita_liquida = _soma(rows, 'receita_liquida');
    const cmv = _soma(rows, 'cmv');
    const receita_bruta = _soma(rows, 'receita_bruta');
    const receita_potencial = _soma(rows, 'receita_potencial');
    const receita_tabela_efetiva = _soma(rows, 'receita_tabela_efetiva');
    const desconto_absoluto = _soma(rows, 'desconto_absoluto');
    const impostos = _soma(rows, 'impostos');
    const quantidade_vendida = _soma(rows, 'quantidade_vendida');
    const qtd = quantidade_vendida || NaN;
    const margem_rs = receita_liquida - cmv;
    return {
        receita_liquida, cmv, receita_bruta, quantidade_vendida,
        margem_pct: receita_liquida > 0 ? margem_rs / receita_liquida : 0,
        preco_tabela_un: quantidade_vendida > 0 ? receita_tabela_efetiva / qtd : 0,
        preco_base_pedido_un: quantidade_vendida > 0 ? receita_potencial / qtd : 0,
        divergencia_un: quantidade_vendida > 0 ? (receita_potencial - receita_tabela_efetiva) / qtd : 0,
        desconto_un: quantidade_vendida > 0 ? desconto_absoluto / qtd : 0,
        imposto_un: quantidade_vendida > 0 ? impostos / qtd : 0,
        custo_un: quantidade_vendida > 0 ? cmv / qtd : 0,
    };
}

// Recalcula o ranking Jun x Jul (mesma lógica de causa-raiz do bridge nacional,
// só que rodando no cliente pra reagir ao filtro de UF sem nova consulta).
function _calcularRankingItens(ufFiltro) {
    const { periodo_comp, periodo_recente, kpis_mensais } = dashboardData;
    const [mesComp, anoComp] = periodo_comp.split('/');
    const [mesRec, anoRec] = periodo_recente.split('/');
    const prefixoBase = `${anoComp}-${mesComp}`;
    const prefixoComp = `${anoRec}-${mesRec}`;
    const diasUteisComp = kpis_mensais.find(d => `${d.mes}` === mesRec.replace(/^0/, '') && `${d.ano}` === anoRec).dias_uteis || 1;

    const porSku = {};
    auditoriaState.linhasBrutas.forEach(r => {
        if (ufFiltro && r.uf !== ufFiltro) return;
        const ehBase = r.data.startsWith(prefixoBase);
        const ehComp = r.data.startsWith(prefixoComp);
        if (!ehBase && !ehComp) return;
        if (!porSku[r.mat_cd_material]) porSku[r.mat_cd_material] = { base: [], comp: [] };
        porSku[r.mat_cd_material][ehBase ? 'base' : 'comp'].push(r);
    });

    const resultado = [];
    Object.entries(porSku).forEach(([sku, { base, comp }]) => {
        const agB = _agregarPeriodo(base);
        const agC = _agregarPeriodo(comp);
        if (agB.receita_bruta <= 500 && agC.receita_bruta <= 500) return;
        const meta = (base[0] || comp[0]);

        let causa_principal;
        if (agC.quantidade_vendida <= 0 && agB.quantidade_vendida > 0) {
            causa_principal = 'Parou de vender no período';
        } else if (agB.quantidade_vendida <= 0 && agC.quantidade_vendida > 0) {
            causa_principal = 'Novo no período';
        } else {
            const qtdDiaComp = agC.quantidade_vendida / diasUteisComp;
            const fatores = {
                'Preço Tabela (SAP)': (agC.preco_tabela_un - agB.preco_tabela_un) * qtdDiaComp,
                'Divergência de Lançamento': (agC.divergencia_un - agB.divergencia_un) * qtdDiaComp,
                'Desconto': -(agC.desconto_un - agB.desconto_un) * qtdDiaComp,
                'Impostos': -(agC.imposto_un - agB.imposto_un) * qtdDiaComp,
                'Custo (CMV)': -(agC.custo_un - agB.custo_un) * qtdDiaComp,
            };
            const negativos = Object.entries(fatores).filter(([, v]) => v < 0);
            causa_principal = negativos.length ? negativos.sort((a, b) => a[1] - b[1])[0][0] : 'Sem fator negativo';
        }

        resultado.push({
            mat_cd_material: sku,
            mat_ds_material: meta.mat_ds_material,
            segmento: meta.segmento,
            receita_bruta_comp: agC.receita_bruta,
            margem_pct_base: agB.margem_pct,
            margem_pct_comp: agC.margem_pct,
            delta_margem_pct: agC.margem_pct - agB.margem_pct,
            causa_principal,
        });
    });

    return resultado.sort((a, b) => a.delta_margem_pct - b.delta_margem_pct);
}

// Série diária de um SKU, agregada pela UF ativa (soma entre lojas daquela UF,
// ou de todas se não houver filtro), com a loja "principal" do dia anotada.
function _agregarSerieDiaria(rowsDoSku, ufFiltro) {
    const filtradas = ufFiltro ? rowsDoSku.filter(r => r.uf === ufFiltro) : rowsDoSku;
    const porData = {};
    filtradas.forEach(r => {
        if (!porData[r.data]) porData[r.data] = [];
        porData[r.data].push(r);
    });

    const pontos = {};
    Object.entries(porData).forEach(([data, rows]) => {
        const receita_liquida = _soma(rows, 'receita_liquida');
        const cmv = _soma(rows, 'cmv');
        const desconto_absoluto = _soma(rows, 'desconto_absoluto');
        const quantidade_vendida = _soma(rows, 'quantidade_vendida');
        const receita_tabela_efetiva = _soma(rows, 'receita_tabela_efetiva');
        const qtd = quantidade_vendida || 1;
        const margem_rs = receita_liquida - cmv;
        const principal = _escolherLojaPrincipal(rows);
        pontos[data] = {
            data,
            margem_rs,
            margem_pct: receita_liquida > 0 ? margem_rs / receita_liquida : 0,
            quantidade_vendida,
            preco_tabela_un: receita_tabela_efetiva / qtd,
            custo_un: cmv / qtd,
            desconto_un: desconto_absoluto / qtd,
            n_lojas: new Set(rows.map(r => r.centro)).size,
            loja_principal: principal ? principal.centro : null,
            preco_loja_principal: principal ? principal.preco_vkp2 : null,
            vkp2_data_inicio: principal ? principal.vkp2_data_inicio : null,
            vkp2_data_fim: principal ? principal.vkp2_data_fim : null,
        };
    });
    return pontos;
}

function renderAuditoriaPanel() {
    const { tendencia_diaria_skus, periodo_comp, periodo_recente } = dashboardData;
    const panel = document.getElementById('auditoria-panel');
    const linhasBrutas = _unzipColunar(tendencia_diaria_skus);
    if (!linhasBrutas.length) {
        panel.style.display = 'none';
        return;
    }

    const mesJunLabel = periodoLabel(dashboardData.kpis_mensais.find(d => `${d.mes}` === periodo_comp.split('/')[0].replace(/^0/, '') && `${d.ano}` === periodo_comp.split('/')[1]).periodo);
    const mesRecLabel = periodo_recente ? periodoLabel(`${periodo_recente.split('/')[1]}-${periodo_recente.split('/')[0]}`) : '';
    document.getElementById('auditoria-title').textContent = `Corrediças: ${mesJunLabel} vs. ${mesRecLabel}, item a item`;

    const tendenciaPorSku = {};
    linhasBrutas.forEach(r => {
        if (!tendenciaPorSku[r.mat_cd_material]) tendenciaPorSku[r.mat_cd_material] = [];
        tendenciaPorSku[r.mat_cd_material].push(r);
    });
    const todasDatas = [...new Set(linhasBrutas.map(r => r.data))].sort();
    const todasUfs = [...new Set(linhasBrutas.map(r => r.uf))].sort();
    const descPorSku = {};
    linhasBrutas.forEach(r => { if (!descPorSku[r.mat_cd_material]) descPorSku[r.mat_cd_material] = r.mat_ds_material; });

    const ufSelect = document.getElementById('auditoria-uf');
    ufSelect.innerHTML = '<option value="">Todas as UFs</option>' + todasUfs.map(uf => `<option value="${uf}">${uf}</option>`).join('');
    ufSelect.addEventListener('change', (e) => {
        auditoriaState.ufFiltro = e.target.value;
        auditoriaState.itens = _calcularRankingItens(auditoriaState.ufFiltro);
        _renderAuditoriaTable();
        _renderAuditoriaChart();
    });

    auditoriaState = {
        linhasBrutas,
        tendenciaPorSku,
        todasDatas,
        descPorSku,
        ufFiltro: '',
        itens: [],
        selecionados: new Set(),
        metrica: 'margem_pct',
        busca: '',
    };
    auditoriaState.itens = _calcularRankingItens('');

    const CAUSAS_SEM_SERIE_UTIL = ['Novo no período', 'Parou de vender no período'];
    const piores3 = auditoriaState.itens
        .filter(s => !CAUSAS_SEM_SERIE_UTIL.includes(s.causa_principal))
        .slice(0, 3)
        .map(s => s.mat_cd_material);
    auditoriaState.selecionados = new Set(piores3);

    document.getElementById('auditoria-metric-toggle').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-metric]');
        if (!btn) return;
        document.querySelectorAll('#auditoria-metric-toggle button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        auditoriaState.metrica = btn.dataset.metric;
        _renderAuditoriaChart();
    });

    document.getElementById('auditoria-search').addEventListener('input', (e) => {
        auditoriaState.busca = e.target.value.trim().toLowerCase();
        _renderAuditoriaTable();
    });

    _renderAuditoriaTable();
    _renderAuditoriaChart();
}

function _renderAuditoriaTable() {
    const { itens, busca, selecionados } = auditoriaState;
    const tbody = document.querySelector('#auditoria-table tbody');
    const filtrados = busca
        ? itens.filter(s => s.mat_cd_material.toLowerCase().includes(busca) || s.mat_ds_material.toLowerCase().includes(busca))
        : itens;

    tbody.innerHTML = filtrados.map(sku => {
        const segClasse = sku.segmento === 'Shopping' ? 'segmento-shopping' : 'segmento-nao-shopping';
        const marcado = selecionados.has(sku.mat_cd_material);
        return `
            <tr data-sku="${sku.mat_cd_material}" class="${marcado ? 'selecionado' : ''}">
                <td><input type="checkbox" class="auditoria-checkbox" ${marcado ? 'checked' : ''}></td>
                <td><strong>${sku.mat_cd_material}</strong></td>
                <td style="max-width: 240px; overflow: hidden; text-overflow: ellipsis;">${sku.mat_ds_material}</td>
                <td><span class="segmento-tag ${segClasse}">${sku.segmento}</span></td>
                <td>${fmtMoney0(sku.receita_bruta_comp)}</td>
                <td>${fmtPct(sku.margem_pct_base)}</td>
                <td>${fmtPct(sku.margem_pct_comp)}</td>
                <td>${createBadge(sku.delta_margem_pct, false, true)}</td>
                <td>${causaBadge(sku.causa_principal)}</td>
            </tr>
        `;
    }).join('');

    if (!filtrados.length) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:var(--text-muted); padding: 20px;">Nenhum item com receita relevante nessa UF no período.</td></tr>`;
    }

    tbody.querySelectorAll('tr[data-sku]').forEach(tr => {
        tr.addEventListener('click', (e) => {
            const sku = tr.dataset.sku;
            if (e.target.tagName !== 'INPUT') {
                const cb = tr.querySelector('input');
                cb.checked = !cb.checked;
            }
            const checked = tr.querySelector('input').checked;
            if (checked) auditoriaState.selecionados.add(sku); else auditoriaState.selecionados.delete(sku);
            tr.classList.toggle('selecionado', checked);
            _renderAuditoriaChart();
        });
    });
}

function _fmtDataBR(iso) {
    if (!iso || iso === 'None' || iso === 'NaT') return null;
    const [ano, mes, dia] = iso.split('-');
    return `${dia}/${mes}/${ano}`;
}

function _fmtVigencia(inicio, fim) {
    const ini = _fmtDataBR(inicio);
    if (!ini) return 'sem registro na VKP2 nesse dia (preço estimado)';
    if (!fim || fim === '9999-12-31') return `vigente desde ${ini}`;
    return `vigente de ${ini} a ${_fmtDataBR(fim)}`;
}

function _renderAuditoriaChart() {
    const { tendenciaPorSku, todasDatas, selecionados, metrica, itens, ufFiltro, descPorSku } = auditoriaState;
    const meta = AUDITORIA_METRICAS[metrica];
    const skusSelecionados = [...selecionados];
    const ufTexto = ufFiltro ? `, filtrado pra <b>${ufFiltro}</b>` : '';

    const hint = document.getElementById('auditoria-chart-hint');
    hint.innerHTML = skusSelecionados.length
        ? `Mostrando <b>${meta.label}</b> por dia para ${skusSelecionados.length} item(ns) selecionado(s)${ufTexto}. Passe o mouse num ponto pra ver loja, preço vigente e desde quando. A campanha "Antes do Apito" rodou nos dias 18-19/06.`
        : `Selecione um ou mais itens na tabela abaixo pra ver a série diária de <b>${meta.label}</b>${ufTexto}.`;

    const datasets = skusSelecionados.map((sku, i) => {
        const item = itens.find(s => s.mat_cd_material === sku);
        const desc = item ? item.mat_ds_material : (descPorSku[sku] || '');
        const porData = _agregarSerieDiaria(tendenciaPorSku[sku] || [], ufFiltro);
        const pontosAlinhados = todasDatas.map(d => porData[d] || null);
        return {
            label: `${sku} — ${desc.slice(0, 28)}`,
            data: pontosAlinhados.map(p => (p ? p[metrica] : null)),
            borderColor: AUDITORIA_CORES[i % AUDITORIA_CORES.length],
            backgroundColor: AUDITORIA_CORES[i % AUDITORIA_CORES.length],
            spanGaps: true,
            tension: 0.25,
            pointRadius: 3,
            pointHoverRadius: 6,
            borderWidth: 2,
            _pontos: pontosAlinhados,
        };
    });

    if (window._auditoriaChartInstance) {
        window._auditoriaChartInstance.destroy();
    }
    window._auditoriaChartInstance = new Chart(document.getElementById('auditoriaChart').getContext('2d'), {
        type: 'line',
        data: {
            labels: todasDatas.map(d => {
                const [, m, day] = d.split('-');
                return `${day}/${m}`;
            }),
            datasets,
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10.5 } } },
                tooltip: {
                    usePointStyle: true,
                    padding: 12,
                    titleFont: { size: 13, weight: '700' },
                    bodyFont: { size: 12 },
                    bodySpacing: 5,
                    footerFont: { size: 11, style: 'normal' },
                    boxPadding: 4,
                    callbacks: {
                        title: (items) => {
                            if (!items.length) return '';
                            const p = items[0].dataset._pontos[items[0].dataIndex];
                            return p ? _fmtDataBR(p.data) : items[0].label;
                        },
                        label: (ctx) => {
                            const p = ctx.dataset._pontos[ctx.dataIndex];
                            if (!p) return `${ctx.dataset.label}: sem venda nesse dia`;
                            return `${ctx.dataset.label.split(' — ')[0]}: ${meta.fmt(p[metrica])}`;
                        },
                        afterLabel: (ctx) => {
                            const p = ctx.dataset._pontos[ctx.dataIndex];
                            if (!p) return [];
                            const linhas = [`  Qtd vendida: ${p.quantidade_vendida.toFixed(0)} un`];
                            if (p.n_lojas > 1) {
                                // Preço tabela do gráfico é uma média ponderada entre lojas — nunca vai
                                // bater com uma linha específica da VKP2. Mostra o valor da loja principal
                                // separado, pra isso ficar rastreável.
                                linhas.push(`  Preço tabela (méd. ponderada, ${p.n_lojas} lojas): ${fmtMoney(p.preco_tabela_un)}`);
                                const precoLoja = p.preco_loja_principal != null ? fmtMoney(p.preco_loja_principal) : 'estimado (sem VKP2)';
                                linhas.push(`  Loja principal ${p.loja_principal} (maior volume): ${precoLoja}`);
                                linhas.push(`  → ${_fmtVigencia(p.vkp2_data_inicio, p.vkp2_data_fim)}`);
                                linhas.push(`  +${p.n_lojas - 1} outra${p.n_lojas > 2 ? 's' : ''} loja${p.n_lojas > 2 ? 's' : ''} com preço próprio, não somado aqui`);
                            } else {
                                linhas.push(`  Preço tabela: ${fmtMoney(p.preco_tabela_un)} · Loja ${p.loja_principal}`);
                                linhas.push(`  → ${_fmtVigencia(p.vkp2_data_inicio, p.vkp2_data_fim)}`);
                            }
                            linhas.push(`  Custo/Un: ${fmtMoney(p.custo_un)} · Desconto/Un: ${fmtMoney(p.desconto_un)}`);
                            return linhas;
                        },
                    },
                },
            },
            scales: {
                y: { ticks: { callback: (v) => meta.fmt(v), font: { size: 11 } }, grid: { color: '#EEF2EF' } },
                x: { grid: { display: false }, ticks: { font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 16 } }
            }
        }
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

// ==========================================================================
// NAVEGAÇÃO POR ABAS + TOGGLE MÉDIA DIA / TOTAL
// ==========================================================================

const CANVAS_POR_ABA = {
    geral: ['trendChart'],
    maijun: ['bridgeChart', 'bridgeChartShopping', 'bridgeChartNaoShopping', 'bridgeChartApito', 'bridgeChartApitoDemais'],
    junjul: ['bridgeChartRecente', 'auditoriaChart'],
};

function _resizeChartsDaAba(tab) {
    (CANVAS_POR_ABA[tab] || []).forEach(id => {
        const chart = Chart.getChart(id);
        if (chart) chart.resize();
    });
}

function _trocarAba(tab) {
    document.querySelectorAll('.tab-page').forEach(p => p.classList.toggle('active', p.id === `tab-${tab}`));
    document.querySelectorAll('#main-nav li').forEach(li => li.classList.toggle('active', li.dataset.tab === tab));
    _resizeChartsDaAba(tab);
}

let modoMaiJun = 'dia';
let modoJunJul = 'dia';

function renderAbaMaiJun(modo) {
    const { dMai, dJun } = renderMainKPIs(modo);
    renderSherlockUnitPanel(dMai, dJun);
    renderBridgeChart('bridgeChart', dashboardData.bridge_nacional, modo, {
        labelBase: modo === 'dia' ? 'Mai/dia útil' : 'Mai (total)',
        labelFinal: modo === 'dia' ? 'Jun/dia útil' : 'Jun (total)',
    });
    renderConclusion(modo);
    renderShoppingPanel(modo);
    renderApitoPanel(modo);
    renderUfTable();
    renderSkuTable();
}

function renderAbaJunJul(modo) {
    renderRecentePanel(modo);
}

function _configurarToggle(containerId, onMudar) {
    const container = document.getElementById(containerId);
    container.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-modo]');
        if (!btn) return;
        container.querySelectorAll('button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        onMudar(btn.dataset.modo);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    // Conteúdo mode-invariante (renderizado uma vez só)
    renderRecomendacaoPanel();
    renderRoiApitoPanel();
    renderAuditoriaPanel();
    renderTrendChart();

    // Conteúdo dependente do toggle Média Dia / Total, por aba
    renderAbaMaiJun(modoMaiJun);
    renderAbaJunJul(modoJunJul);

    _configurarToggle('modo-toggle-maijun', (modo) => { modoMaiJun = modo; renderAbaMaiJun(modo); });
    _configurarToggle('modo-toggle-junjul', (modo) => { modoJunJul = modo; renderAbaJunJul(modo); });

    document.querySelectorAll('#main-nav li').forEach(li => {
        li.addEventListener('click', () => _trocarAba(li.dataset.tab));
    });
});
