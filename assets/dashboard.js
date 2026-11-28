// assets/dashboard.js - Logica client-side per Dashboard Statistiche AnalisiCalcio.it
(function () {
  'use strict';

  var state = {
    leagueId: '135',
    season: new Date().getFullYear().toString(),
    activeTab: 'matches',
    matchFilter: 'all',
    searchTeam: '',
    selectedMatchId: null,
    matches: [],
    standings: [],
    players: [],
    playerSort: 'goals',
    playerSearch: '',
    detailTab: 'h2h',
    detailData: {
      h2h: null,
      injuries: null,
      details: null
    },
    loading: {
      matches: false,
      standings: false,
      players: false,
      detail: false
    }
  };

  var LEAGUES = [
    { id: '135', name: 'Serie A', flag: '🇮🇹' },
    { id: '136', name: 'Serie B', flag: '🇮🇹' },
    { id: '39', name: 'Premier League', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
    { id: '140', name: 'La Liga', flag: '🇪🇸' },
    { id: '78', name: 'Bundesliga', flag: '🇩🇪' },
    { id: '61', name: 'Ligue 1', flag: '🇫🇷' },
    { id: '2', name: 'Champions League', flag: '🇪🇺' },
    { id: '3', name: 'Europa League', flag: '🇪🇺' },
    { id: '848', name: 'Conference League', flag: '🇪🇺' },
    { id: '94', name: 'Liga Portugal', flag: '🇵🇹' },
    { id: '88', name: 'Eredivisie', flag: '🇳🇱' },
    { id: '253', name: 'MLS', flag: '🇺🇸' }
  ];

  function formatDateTimeRome(isoStr) {
    if (!isoStr) return '--:--';
    try {
      var d = new Date(isoStr);
      if (isNaN(d.getTime())) return isoStr;
      var day = String(d.getDate()).padStart(2, '0');
      var month = String(d.getMonth() + 1).padStart(2, '0');
      var hours = String(d.getHours()).padStart(2, '0');
      var minutes = String(d.getMinutes()).padStart(2, '0');
      return day + '/' + month + ' ' + hours + ':' + minutes;
    } catch (e) {
      return isoStr;
    }
  }

  function formatDateRome(isoStr) {
    if (!isoStr) return '--/--/----';
    try {
      var d = new Date(isoStr);
      if (isNaN(d.getTime())) return isoStr;
      var day = String(d.getDate()).padStart(2, '0');
      var month = String(d.getMonth() + 1).padStart(2, '0');
      var year = d.getFullYear();
      return day + '/' + month + '/' + year;
    } catch (e) {
      return isoStr;
    }
  }

  function isMatchFinished(m) {
    if (!m) return false;
    var st = (m.status || '').toUpperCase();
    var raw = (m.rawStatus || '').toLowerCase();
    return st === 'FINISHED' || st === 'FT' || st === 'AET' || st === 'PEN' || raw === 'finished' ||
      (typeof m.homeGoals === 'number' && typeof m.awayGoals === 'number' && st !== 'LIVE' && st !== 'IN_PLAY');
  }

  function isMatchLive(m) {
    if (!m) return false;
    var st = (m.status || '').toUpperCase();
    var raw = (m.rawStatus || '').toLowerCase();
    return st === 'LIVE' || st === 'IN_PLAY' || st === '1H' || st === '2H' || st === 'HT' || raw === 'live';
  }

  function getFinishedMatchesForTeam(teamId, allMatches) {
    var idNum = Number(teamId);
    return allMatches.filter(function (m) {
      var hId = Number(m.homeTeamId);
      var aId = Number(m.awayTeamId);
      return (hId === idNum || aId === idNum) && isMatchFinished(m);
    }).sort(function (a, b) {
      return new Date(b.date || b.matchDate) - new Date(a.date || a.matchDate);
    });
  }

  function calculateFormLast5(teamId, allMatches) {
    var teamMatches = getFinishedMatchesForTeam(teamId, allMatches).slice(0, 5);
    var idNum = Number(teamId);
    return teamMatches.map(function (m) {
      var isHome = Number(m.homeTeamId) === idNum;
      var hG = Number(m.homeGoals) || 0;
      var aG = Number(m.awayGoals) || 0;
      if (hG === aG) return { res: 'N', label: 'Pareggio', score: hG + '-' + aG, date: m.date };
      if (isHome) {
        return hG > aG
          ? { res: 'V', label: 'Vittoria', score: hG + '-' + aG, date: m.date }
          : { res: 'P', label: 'Sconfitta', score: hG + '-' + aG, date: m.date };
      } else {
        return aG > hG
          ? { res: 'V', label: 'Vittoria', score: aG + '-' + hG, date: m.date }
          : { res: 'P', label: 'Sconfitta', score: aG + '-' + hG, date: m.date };
      }
    });
  }

  function calculateTeamMetrics(teamId, allMatches) {
    var finished = getFinishedMatchesForTeam(teamId, allMatches);
    var total = finished.length;
    var idNum = Number(teamId);
    if (total === 0) {
      return {
        played: 0,
        pctOver15: 0,
        pctOver25: 0,
        pctBothScore: 0,
        pctCleanSheet: 0,
        avgGoalsFor: 0,
        avgGoalsAgainst: 0
      };
    }

    var over15Count = 0;
    var over25Count = 0;
    var bothScoreCount = 0;
    var cleanSheetCount = 0;
    var totalGoalsFor = 0;
    var totalGoalsAgainst = 0;

    finished.forEach(function (m) {
      var isHome = Number(m.homeTeamId) === idNum;
      var gFor = isHome ? (Number(m.homeGoals) || 0) : (Number(m.awayGoals) || 0);
      var gAgainst = isHome ? (Number(m.awayGoals) || 0) : (Number(m.homeGoals) || 0);
      var sumGoals = gFor + gAgainst;

      totalGoalsFor += gFor;
      totalGoalsAgainst += gAgainst;

      if (sumGoals > 1) over15Count++;
      if (sumGoals > 2) over25Count++;
      if (gFor > 0 && gAgainst > 0) bothScoreCount++;
      if (gAgainst === 0) cleanSheetCount++;
    });

    return {
      played: total,
      pctOver15: Math.round((over15Count / total) * 100),
      pctOver25: Math.round((over25Count / total) * 100),
      pctBothScore: Math.round((bothScoreCount / total) * 100),
      pctCleanSheet: Math.round((cleanSheetCount / total) * 100),
      avgGoalsFor: (totalGoalsFor / total).toFixed(2),
      avgGoalsAgainst: (totalGoalsAgainst / total).toFixed(2)
    };
  }

  function fetchApi(type, params) {
    var qs = new URLSearchParams();
    qs.set('type', type);
    if (params) {
      Object.keys(params).forEach(function (k) {
        if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
          qs.set(k, params[k]);
        }
      });
    }
    return fetch('/api/stats?' + qs.toString())
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });
  }

  function loadMatches() {
    state.loading.matches = true;
    renderMatchesSection();
    return fetchApi('matches', { leagueId: state.leagueId, season: state.season })
      .then(function (data) {
        state.matches = (data && data.matches) || [];
        state.loading.matches = false;
        // Seleziona la prima partita in programma o la prima in assoluto
        if (state.matches.length > 0) {
          var firstUpcoming = state.matches.find(function (m) { return !isMatchFinished(m); });
          state.selectedMatchId = firstUpcoming ? firstUpcoming.fixtureId || firstUpcoming.id : state.matches[0].fixtureId || state.matches[0].id;
        } else {
          state.selectedMatchId = null;
        }
        renderMatchesSection();
        loadDetailData();
      })
      .catch(function (err) {
        state.matches = [];
        state.loading.matches = false;
        renderMatchesSection();
      });
  }

  function loadStandings() {
    state.loading.standings = true;
    renderStandingsSection();
    return fetchApi('standings', { leagueId: state.leagueId, season: state.season })
      .then(function (data) {
        state.standings = (data && data.standings) || [];
        state.loading.standings = false;
        renderStandingsSection();
      })
      .catch(function (err) {
        state.standings = [];
        state.loading.standings = false;
        renderStandingsSection();
      });
  }

  function loadPlayers() {
    state.loading.players = true;
    renderPlayersSection();
    return fetchApi('player-stats', { leagueId: state.leagueId, season: state.season })
      .then(function (data) {
        state.players = (data && data.players) || [];
        state.loading.players = false;
        renderPlayersSection();
      })
      .catch(function (err) {
        state.players = [];
        state.loading.players = false;
        renderPlayersSection();
      });
  }

  function loadDetailData() {
    if (!state.selectedMatchId) {
      state.detailData = { h2h: null, injuries: null, details: null };
      renderDetailPanel();
      return;
    }
    var currentMatch = state.matches.find(function (m) {
      return String(m.fixtureId || m.id) === String(state.selectedMatchId);
    });
    if (!currentMatch) {
      renderDetailPanel();
      return;
    }

    state.loading.detail = true;
    renderDetailPanel();

    var calls = [];

    // H2H
    calls.push(
      fetchApi('h2h', {
        homeTeamId: currentMatch.homeTeamId,
        awayTeamId: currentMatch.awayTeamId,
        last: 10
      }).then(function (d) { state.detailData.h2h = d; }).catch(function () { state.detailData.h2h = null; })
    );

    // Injuries
    calls.push(
      fetchApi('injuries', {
        leagueId: state.leagueId,
        season: state.season
      }).then(function (d) { state.detailData.injuries = d; }).catch(function () { state.detailData.injuries = null; })
    );

    // Fixture Details
    calls.push(
      fetchApi('fixture-details', {
        fixtureId: currentMatch.fixtureId || currentMatch.id
      }).then(function (d) { state.detailData.details = d; }).catch(function () { state.detailData.details = null; })
    );

    Promise.all(calls).then(function () {
      state.loading.detail = false;
      renderDetailPanel();
    });
  }

  function renderMatchesSection() {
    var container = document.getElementById('matches-list');
    if (!container) return;

    if (state.loading.matches) {
      container.innerHTML = '<div class="p-8 text-center text-slate-400"><div class="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent mb-3"></div><p class="text-sm">Caricamento partite in corso...</p></div>';
      return;
    }

    var list = state.matches.slice();

    if (state.searchTeam.trim()) {
      var q = state.searchTeam.toLowerCase().trim();
      list = list.filter(function (m) {
        return (m.homeTeam && m.homeTeam.toLowerCase().indexOf(q) !== -1) ||
               (m.awayTeam && m.awayTeam.toLowerCase().indexOf(q) !== -1);
      });
    }

    if (state.matchFilter === 'scheduled') {
      list = list.filter(function (m) { return !isMatchFinished(m); });
      list.sort(function (a, b) { return new Date(a.date || a.matchDate) - new Date(b.date || b.matchDate); });
    } else if (state.matchFilter === 'finished') {
      list = list.filter(function (m) { return isMatchFinished(m); });
      list.sort(function (a, b) { return new Date(b.date || b.matchDate) - new Date(a.date || a.matchDate); });
    } else {
      var scheduled = list.filter(function (m) { return !isMatchFinished(m); });
      var finished = list.filter(function (m) { return isMatchFinished(m); });
      scheduled.sort(function (a, b) { return new Date(a.date || a.matchDate) - new Date(b.date || b.matchDate); });
      finished.sort(function (a, b) { return new Date(b.date || b.matchDate) - new Date(a.date || a.matchDate); });
      list = scheduled.concat(finished);
    }

    if (list.length === 0) {
      container.innerHTML = '<div class="p-8 text-center text-slate-500 bg-white rounded-2xl border border-slate-200"><p class="text-base font-semibold">Nessuna partita trovata</p><p class="text-xs text-slate-400 mt-1">Seleziona un altro campionato o azzera la ricerca.</p></div>';
      return;
    }

    var html = list.map(function (m) {
      var id = m.fixtureId || m.id;
      var isSelected = String(id) === String(state.selectedMatchId);
      var finished = isMatchFinished(m);
      var live = isMatchLive(m);

      var badgeClass = 'bg-slate-100 text-slate-700';
      var badgeText = formatDateTimeRome(m.date || m.matchDate);
      if (live) {
        badgeClass = 'bg-red-600 text-white animate-pulse';
        badgeText = 'LIVE';
      } else if (finished) {
        badgeClass = 'bg-emerald-100 text-emerald-800';
        badgeText = 'FINALE';
      }

      var scoreBlock = '';
      if (finished || live) {
        var hG = m.homeGoals !== null && m.homeGoals !== undefined ? m.homeGoals : '-';
        var aG = m.awayGoals !== null && m.awayGoals !== undefined ? m.awayGoals : '-';
        scoreBlock = '<div class="text-right font-black text-lg text-slate-900 tracking-tight">' + hG + ' - ' + aG + '</div>';
      } else {
        scoreBlock = '<div class="text-right text-xs font-semibold text-blue-700">In programma</div>';
      }

      return '<div data-match-id="' + id + '" class="match-card cursor-pointer p-4 rounded-xl border transition-all mb-3 ' +
        (isSelected ? 'border-blue-600 bg-blue-50/60 shadow-sm' : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm') + '">' +
        '<div class="flex justify-between items-center mb-2">' +
          '<span class="px-2.5 py-0.5 rounded-full text-xs font-bold tracking-wide ' + badgeClass + '">' + badgeText + '</span>' +
          '<span class="text-[11px] font-semibold text-slate-400">' + (m.league || 'Campionato') + '</span>' +
        '</div>' +
        '<div class="flex justify-between items-center gap-3">' +
          '<div class="space-y-1.5 flex-1 min-w-0">' +
            '<div class="font-bold text-sm text-slate-900 truncate">' + (m.homeTeam || 'Casa') + '</div>' +
            '<div class="font-bold text-sm text-slate-900 truncate">' + (m.awayTeam || 'Trasferta') + '</div>' +
          '</div>' +
          scoreBlock +
        '</div>' +
      '</div>';
    }).join('');

    container.innerHTML = html;

    var cards = container.querySelectorAll('.match-card');
    cards.forEach(function (card) {
      card.addEventListener('click', function () {
        var mId = card.getAttribute('data-match-id');
        if (state.selectedMatchId !== mId) {
          state.selectedMatchId = mId;
          renderMatchesSection();
          loadDetailData();
        }
      });
    });
  }

  function metricBox(title, homeVal, awayVal, homeName, awayName) {
    return '<div class="bg-slate-50 p-3 rounded-xl border border-slate-200/70">' +
      '<div class="text-[11px] font-bold text-slate-500 mb-2 truncate">' + title + '</div>' +
      '<div class="flex justify-between items-center text-xs">' +
        '<span class="font-black text-slate-900" title="' + homeName + '">' + homeVal + '</span>' +
        '<span class="text-[10px] text-slate-400 font-medium">vs</span>' +
        '<span class="font-black text-slate-900" title="' + awayName + '">' + awayVal + '</span>' +
      '</div></div>';
  }

  function renderDetailPanel() {
    var container = document.getElementById('match-detail-panel');
    if (!container) return;

    if (!state.selectedMatchId) {
      container.innerHTML = '<div class="p-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200"><p class="text-base font-semibold">Seleziona una partita</p><p class="text-xs text-slate-400 mt-1">Clicca su un incontro per visualizzare l\'analisi dettagliata.</p></div>';
      return;
    }

    var m = state.matches.find(function (x) {
      return String(x.fixtureId || x.id) === String(state.selectedMatchId);
    });

    if (!m) {
      container.innerHTML = '<div class="p-8 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">Partita non trovata</div>';
      return;
    }

    var homeMetrics = calculateTeamMetrics(m.homeTeamId, state.matches);
    var awayMetrics = calculateTeamMetrics(m.awayTeamId, state.matches);
    var homeForm = calculateFormLast5(m.homeTeamId, state.matches);
    var awayForm = calculateFormLast5(m.awayTeamId, state.matches);

    var formPills = function (arr) {
      if (!arr || !arr.length) return '<span class="text-xs text-slate-400 italic">N.D.</span>';
      return arr.map(function (it) {
        var bg = it.res === 'V' ? 'bg-emerald-500' : (it.res === 'N' ? 'bg-slate-400' : 'bg-red-500');
        return '<span class="inline-flex items-center justify-center h-6 w-6 rounded-md text-xs font-black text-white ' + bg + '">' + it.res + '</span>';
      }).join(' ');
    };

    var subTabActive = function (name) {
      return state.detailTab === name ? 'border-b-2 border-blue-700 text-blue-700 font-bold' : 'text-slate-500 hover:text-slate-800';
    };

    var subContent = '';
    if (state.loading.detail) {
      subContent = '<div class="p-8 text-center text-slate-400"><div class="inline-block h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-r-transparent mb-2"></div><p class="text-xs">Caricamento dettagli...</p></div>';
    } else if (state.detailTab === 'h2h') {
      subContent = renderH2HContent(state.detailData.h2h, m);
    } else if (state.detailTab === 'injuries') {
      subContent = renderInjuriesContent(state.detailData.injuries, m);
    } else if (state.detailTab === 'details') {
      subContent = renderFixtureDetailsContent(state.detailData.details, m);
    }

    var scoreLabel = isMatchFinished(m)
      ? '<div class="text-right"><span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">Finale</span><div class="text-2xl font-black text-slate-900 mt-1">' + (m.homeGoals !== null ? m.homeGoals : '-') + ' - ' + (m.awayGoals !== null ? m.awayGoals : '-') + '</div></div>'
      : '<span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-100 text-blue-800">In programma</span>';

    container.innerHTML = '<div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm mb-6">' +
      '<div class="flex justify-between items-start mb-4 pb-4 border-b border-slate-100">' +
        '<div><span class="text-xs font-bold uppercase tracking-wider text-blue-700">' + (m.league || 'Campionato') + '</span>' +
        '<h2 class="text-xl font-black text-slate-900 mt-1">' + (m.homeTeam || 'Casa') + ' vs ' + (m.awayTeam || 'Trasferta') + '</h2>' +
        '<p class="text-xs text-slate-500 mt-0.5">Inizio: ' + formatDateTimeRome(m.date || m.matchDate) + '</p></div>' +
        scoreLabel +
      '</div>' +
      '<div class="grid md:grid-cols-2 gap-4 mb-6">' +
        '<div class="bg-slate-50 p-4 rounded-xl border border-slate-100"><div class="text-xs font-semibold text-slate-500 mb-1.5 truncate">Forma: ' + (m.homeTeam || 'Casa') + '</div><div class="flex items-center gap-1.5">' + formPills(homeForm) + '</div></div>' +
        '<div class="bg-slate-50 p-4 rounded-xl border border-slate-100"><div class="text-xs font-semibold text-slate-500 mb-1.5 truncate">Forma: ' + (m.awayTeam || 'Trasferta') + '</div><div class="flex items-center gap-1.5">' + formPills(awayForm) + '</div></div>' +
      '</div>' +
      '<div class="mb-6"><h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Metriche Comparative Stagione</h3><div class="grid grid-cols-2 sm:grid-cols-3 gap-3">' +
        metricBox('% Gare > 1.5 Gol', homeMetrics.pctOver15 + '%', awayMetrics.pctOver15 + '%', m.homeTeam, m.awayTeam) +
        metricBox('% Gare > 2.5 Gol', homeMetrics.pctOver25 + '%', awayMetrics.pctOver25 + '%', m.homeTeam, m.awayTeam) +
        metricBox('% Entrambe a Segno', homeMetrics.pctBothScore + '%', awayMetrics.pctBothScore + '%', m.homeTeam, m.awayTeam) +
        metricBox('% Porta Inviolata', homeMetrics.pctCleanSheet + '%', awayMetrics.pctCleanSheet + '%', m.homeTeam, m.awayTeam) +
        metricBox('Media Gol Fatti', homeMetrics.avgGoalsFor, awayMetrics.avgGoalsFor, m.homeTeam, m.awayTeam) +
        metricBox('Media Gol Subiti', homeMetrics.avgGoalsAgainst, awayMetrics.avgGoalsAgainst, m.homeTeam, m.awayTeam) +
      '</div></div>' +
      '<div><div class="flex gap-4 border-b border-slate-200 text-xs font-semibold mb-4">' +
        '<button type="button" class="py-2 px-1 ' + subTabActive('h2h') + '" data-subtab="h2h">Scontri Diretti (H2H)</button>' +
        '<button type="button" class="py-2 px-1 ' + subTabActive('injuries') + '" data-subtab="injuries">Indisponibili</button>' +
        '<button type="button" class="py-2 px-1 ' + subTabActive('details') + '" data-subtab="details">Statistiche & Formazioni</button>' +
      '</div><div id="subtab-content-area">' + subContent + '</div></div>' +
    '</div>';

    container.querySelectorAll('[data-subtab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = btn.getAttribute('data-subtab');
        if (state.detailTab !== t) {
          state.detailTab = t;
          renderDetailPanel();
        }
      });
    });
  }
  function renderH2HContent(h2hData, match) {
    if (!h2hData || !h2hData.matches || !h2hData.matches.length) {
      return '<div class="p-6 text-center text-slate-400 text-xs bg-slate-50 rounded-xl">Nessuno scontro diretto registrato di recente.</div>';
    }
    var agg = h2hData.aggregates || {};
    var rows = h2hData.matches.slice(0, 8).map(function (it) {
      var score = (it.homeGoals !== undefined && it.awayGoals !== undefined) ? (it.homeGoals + ' - ' + it.awayGoals) : (it.score || '-');
      return '<div class="flex justify-between items-center py-2 border-b border-slate-100 text-xs last:border-b-0">' +
        '<span class="text-slate-400">' + formatDateRome(it.date || it.data) + '</span>' +
        '<span class="font-medium text-slate-800">' + (it.homeTeam || match.homeTeam) + ' - ' + (it.awayTeam || match.awayTeam) + '</span>' +
        '<span class="font-black text-slate-900 bg-slate-100 px-2 py-0.5 rounded">' + score + '</span>' +
      '</div>';
    }).join('');

    return '<div class="space-y-3">' +
      (agg.totalMatches ? '<div class="grid grid-cols-3 gap-2 text-center text-xs bg-blue-50/60 p-3 rounded-xl border border-blue-100">' +
        '<div><div class="font-black text-blue-900 text-sm">' + (agg.vittorieCasa || agg.homeWins || 0) + '</div><div class="text-[10px] text-blue-700">Vittorie ' + match.homeTeam + '</div></div>' +
        '<div><div class="font-black text-blue-900 text-sm">' + (agg.pareggi || agg.draws || 0) + '</div><div class="text-[10px] text-blue-700">Pareggi</div></div>' +
        '<div><div class="font-black text-blue-900 text-sm">' + (agg.vittorieOspite || agg.awayWins || 0) + '</div><div class="text-[10px] text-blue-700">Vittorie ' + match.awayTeam + '</div></div>' +
      '</div>' : '') +
      '<div class="bg-slate-50 p-3 rounded-xl border border-slate-100">' + rows + '</div></div>';
  }

  function renderInjuriesContent(injuriesData, match) {
    var list = (injuriesData && injuriesData.injuries) || [];
    var hId = Number(match.homeTeamId);
    var aId = Number(match.awayTeamId);
    var homeInj = list.filter(function (x) { return Number(x.teamId) === hId; });
    var awayInj = list.filter(function (x) { return Number(x.teamId) === aId; });

    if (!homeInj.length && !awayInj.length) {
      return '<div class="p-6 text-center text-slate-400 text-xs bg-slate-50 rounded-xl">Nessun giocatore attualmente segnalato come indisponibile o squalificato.</div>';
    }

    var renderTeamInj = function (items) {
      if (!items.length) return '<div class="text-xs text-slate-400 italic py-2">Nessun indisponibile</div>';
      return items.map(function (it) {
        return '<div class="flex justify-between py-1.5 border-b border-slate-100 text-xs last:border-b-0">' +
          '<span class="font-semibold text-slate-800">' + it.playerName + '</span>' +
          '<span class="text-slate-500 text-[11px]">' + (it.reason || it.type || 'Non disponibile') + '</span>' +
        '</div>';
      }).join('');
    };

    return '<div class="grid md:grid-cols-2 gap-4">' +
      '<div class="bg-slate-50 p-4 rounded-xl border border-slate-100"><h4 class="text-xs font-bold text-slate-700 mb-2 truncate">' + match.homeTeam + '</h4>' + renderTeamInj(homeInj) + '</div>' +
      '<div class="bg-slate-50 p-4 rounded-xl border border-slate-100"><h4 class="text-xs font-bold text-slate-700 mb-2 truncate">' + match.awayTeam + '</h4>' + renderTeamInj(awayInj) + '</div>' +
    '</div>';
  }

  function renderFixtureDetailsContent(detailsData, match) {
    if (!detailsData || !detailsData.available) {
      return '<div class="p-6 text-center text-slate-400 text-xs bg-slate-50 rounded-xl">Statistiche in-match e formazioni ufficiali disponibili in prossimità del calcio d\'inizio o a fine gara.</div>';
    }

    var stats = detailsData.statistics || {};
    var hStats = (stats.home && stats.home.stats) || {};
    var aStats = (stats.away && stats.away.stats) || {};

    var statRow = function (label, hVal, aVal) {
      var hNum = parseFloat(hVal) || 0;
      var aNum = parseFloat(aVal) || 0;
      var tot = hNum + aNum;
      var hPct = tot > 0 ? Math.round((hNum / tot) * 100) : 50;
      var aPct = 100 - hPct;
      return '<div class="mb-3">' +
        '<div class="flex justify-between text-xs font-semibold mb-1">' +
          '<span class="text-slate-900">' + hVal + '</span>' +
          '<span class="text-slate-500 text-[11px]">' + label + '</span>' +
          '<span class="text-slate-900">' + aVal + '</span>' +
        '</div>' +
        '<div class="h-2 bg-slate-200 rounded-full overflow-hidden flex">' +
          '<div class="bg-blue-600 h-full" style="width:' + hPct + '%"></div>' +
          '<div class="bg-indigo-400 h-full" style="width:' + aPct + '%"></div>' +
        '</div></div>';
    };

    var statsHtml = '<div class="bg-slate-50 p-4 rounded-xl border border-slate-100 mb-4">' +
      statRow('Possesso Palla', hStats.ballPossession || (hStats.possessoPct ? hStats.possessoPct + '%' : '-'), aStats.ballPossession || (aStats.possessoPct ? aStats.possessoPct + '%' : '-')) +
      statRow('Tiri Totali', hStats.totalShots || hStats.tiriTotali || 0, aStats.totalShots || aStats.tiriTotali || 0) +
      statRow('Tiri in Porta', hStats.shotsOnGoal || hStats.tiriInPorta || 0, aStats.shotsOnGoal || aStats.tiriInPorta || 0) +
      statRow('Calci d\'Angolo', hStats.cornerKicks || hStats.corner || 0, aStats.cornerKicks || aStats.corner || 0) +
      statRow('Falli Commessi', hStats.fouls || hStats.falli || 0, aStats.fouls || aStats.falli || 0) +
    '</div>';

    var lineups = detailsData.lineups;
    var lineupsHtml = '';
    if (lineups && (lineups.home || lineups.away)) {
      var renderLineup = function (l) {
        if (!l) return '<div class="text-xs text-slate-400 italic">Formazione non disponibile</div>';
        var players = (l.startXI || []).map(function (p) {
          return '<li class="text-xs text-slate-700 py-0.5 truncate">' + (p.player ? p.player.name : p.name) + '</li>';
        }).join('');
        return '<div><div class="text-xs font-bold text-slate-900 mb-1">Modulo: ' + (l.formation || '-') + '</div>' +
          '<ul class="list-decimal list-inside space-y-0.5">' + players + '</ul></div>';
      };
      lineupsHtml = '<div class="grid md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">' +
        '<div><h4 class="text-xs font-bold text-slate-800 mb-2 truncate">' + match.homeTeam + '</h4>' + renderLineup(lineups.home) + '</div>' +
        '<div><h4 class="text-xs font-bold text-slate-800 mb-2 truncate">' + match.awayTeam + '</h4>' + renderLineup(lineups.away) + '</div>' +
      '</div>';
    }

    return statsHtml + lineupsHtml;
  }

  function renderStandingsSection() {
    var container = document.getElementById('standings-table-container');
    if (!container) return;

    if (state.loading.standings) {
      container.innerHTML = '<div class="p-12 text-center text-slate-400"><div class="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent mb-3"></div><p class="text-sm">Caricamento classifica...</p></div>';
      return;
    }

    var list = state.standings.slice();
    if (state.searchTeam.trim()) {
      var q = state.searchTeam.toLowerCase().trim();
      list = list.filter(function (s) {
        return s.teamName && s.teamName.toLowerCase().indexOf(q) !== -1;
      });
    }

    if (!list.length) {
      container.innerHTML = '<div class="p-8 text-center text-slate-500 bg-white rounded-2xl border border-slate-200"><p class="text-base font-semibold">Nessun dato di classifica disponibile</p></div>';
      return;
    }

    var rows = list.map(function (it, idx) {
      var rank = it.rank || idx + 1;
      var rankClass = rank <= 4 ? 'bg-blue-700 text-white font-bold' : (rank >= list.length - 2 ? 'bg-red-100 text-red-700 font-bold' : 'bg-slate-100 text-slate-700');

      var formHtml = '';
      if (it.form) {
        formHtml = it.form.split('').slice(-5).map(function (ch) {
          var bg = ch === 'W' ? 'bg-emerald-500' : (ch === 'D' ? 'bg-slate-400' : 'bg-red-500');
          var itLetter = ch === 'W' ? 'V' : (ch === 'D' ? 'N' : 'P');
          return '<span class="inline-flex items-center justify-center h-4 w-4 rounded text-[9px] font-black text-white ' + bg + '">' + itLetter + '</span>';
        }).join(' ');
      }

      return '<tr class="border-b border-slate-100 hover:bg-slate-50/70 transition-colors text-xs">' +
        '<td class="py-3 px-3 text-center"><span class="inline-flex items-center justify-center h-6 w-6 rounded-md ' + rankClass + '">' + rank + '</span></td>' +
        '<td class="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">' + (it.teamName || '-') + '</td>' +
        '<td class="py-3 px-2 text-center text-slate-700">' + (it.played || 0) + '</td>' +
        '<td class="py-3 px-2 text-center text-slate-700">' + (it.win || 0) + '</td>' +
        '<td class="py-3 px-2 text-center text-slate-700">' + (it.draw || 0) + '</td>' +
        '<td class="py-3 px-2 text-center text-slate-700">' + (it.loss || 0) + '</td>' +
        '<td class="py-3 px-2 text-center text-slate-500">' + (it.goalsFor || 0) + '</td>' +
        '<td class="py-3 px-2 text-center text-slate-500">' + (it.goalsAgainst || 0) + '</td>' +
        '<td class="py-3 px-2 text-center font-semibold text-slate-700">' + (it.goalDiff > 0 ? '+' + it.goalDiff : (it.goalDiff || 0)) + '</td>' +
        '<td class="py-3 px-3 text-center font-black text-sm text-blue-900">' + (it.points || 0) + '</td>' +
        '<td class="py-3 px-3 text-center"><div class="flex justify-center items-center gap-1">' + formHtml + '</div></td>' +
      '</tr>';
    }).join('');

    container.innerHTML = '<div class="overflow-x-auto bg-white rounded-2xl border border-slate-200 shadow-sm">' +
      '<table class="w-full text-left border-collapse min-w-[620px]">' +
        '<thead class="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">' +
          '<tr><th class="py-3 px-3 text-center w-12">#</th><th class="py-3 px-3">Squadra</th><th class="py-3 px-2 text-center">PG</th><th class="py-3 px-2 text-center">V</th><th class="py-3 px-2 text-center">N</th><th class="py-3 px-2 text-center">P</th><th class="py-3 px-2 text-center">GF</th><th class="py-3 px-2 text-center">GS</th><th class="py-3 px-2 text-center">DR</th><th class="py-3 px-3 text-center">Punti</th><th class="py-3 px-3 text-center">Forma</th></tr>' +
        '</thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table></div>';
  }

  function renderPlayersSection() {
    var container = document.getElementById('players-table-container');
    if (!container) return;

    if (state.loading.players) {
      container.innerHTML = '<div class="p-12 text-center text-slate-400"><div class="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent mb-3"></div><p class="text-sm">Caricamento statistiche atleti...</p></div>';
      return;
    }

    var list = state.players.slice();

    if (state.playerSearch.trim()) {
      var q = state.playerSearch.toLowerCase().trim();
      list = list.filter(function (p) {
        return (p.playerName && p.playerName.toLowerCase().indexOf(q) !== -1) ||
               (p.teamName && p.teamName.toLowerCase().indexOf(q) !== -1);
      });
    }

    list.sort(function (a, b) {
      if (state.playerSort === 'assists') return (b.assists || 0) - (a.assists || 0);
      if (state.playerSort === 'appearances') return (b.appearances || 0) - (a.appearances || 0);
      if (state.playerSort === 'cards') {
        var aC = (a.yellowCards || 0) + (a.redCards || 0);
        var bC = (b.yellowCards || 0) + (b.redCards || 0);
        return bC - aC;
      }
      if (state.playerSort === 'rating') return (b.ratingAvg || 0) - (a.ratingAvg || 0);
      return (b.goals || 0) - (a.goals || 0);
    });

    if (!list.length) {
      container.innerHTML = '<div class="p-8 text-center text-slate-500 bg-white rounded-2xl border border-slate-200"><p class="text-base font-semibold">Nessun dato atleti disponibile</p></div>';
      return;
    }

    var rows = list.slice(0, 50).map(function (p, idx) {
      var cardsTotal = (p.yellowCards || 0) + (p.redCards || 0);
      return '<tr class="border-b border-slate-100 hover:bg-slate-50/70 transition-colors text-xs">' +
        '<td class="py-3 px-3 text-center font-bold text-slate-400">' + (idx + 1) + '</td>' +
        '<td class="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">' + (p.playerName || '-') + '</td>' +
        '<td class="py-3 px-3 text-slate-600 whitespace-nowrap">' + (p.teamName || '-') + '</td>' +
        '<td class="py-3 px-2 text-center font-semibold text-slate-500">' + (p.position || '-') + '</td>' +
        '<td class="py-3 px-2 text-center font-black text-sm text-blue-900">' + (p.goals || 0) + '</td>' +
        '<td class="py-3 px-2 text-center font-semibold text-slate-800">' + (p.assists || 0) + '</td>' +
        '<td class="py-3 px-2 text-center text-slate-700">' + (p.appearances || 0) + '</td>' +
        '<td class="py-3 px-2 text-center text-slate-700">' + cardsTotal + '</td>' +
        '<td class="py-3 px-3 text-center font-bold text-emerald-700">' + (p.ratingAvg ? Number(p.ratingAvg).toFixed(2) : '-') + '</td>' +
      '</tr>';
    }).join('');

    container.innerHTML = '<div class="overflow-x-auto bg-white rounded-2xl border border-slate-200 shadow-sm">' +
      '<table class="w-full text-left border-collapse min-w-[620px]">' +
        '<thead class="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">' +
          '<tr><th class="py-3 px-3 text-center w-12">#</th><th class="py-3 px-3">Calciatore</th><th class="py-3 px-3">Squadra</th><th class="py-3 px-2 text-center">Ruolo</th><th class="py-3 px-2 text-center">Gol</th><th class="py-3 px-2 text-center">Assist</th><th class="py-3 px-2 text-center">Presenze</th><th class="py-3 px-2 text-center">Cartellini</th><th class="py-3 px-3 text-center">Media Voto</th></tr>' +
        '</thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table></div>';
  }

  function init() {
    var leagueSelect = document.getElementById('league-select');
    var seasonSelect = document.getElementById('season-select');
    var searchInput = document.getElementById('team-search-input');
    var playerSearchInput = document.getElementById('player-search-input');

    if (leagueSelect) {
      leagueSelect.value = state.leagueId;
      leagueSelect.addEventListener('change', function () {
        state.leagueId = leagueSelect.value;
        refreshTab();
      });
    }

    if (seasonSelect) {
      seasonSelect.value = state.season;
      seasonSelect.addEventListener('change', function () {
        state.season = seasonSelect.value;
        refreshTab();
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.searchTeam = searchInput.value;
        if (state.activeTab === 'matches') renderMatchesSection();
        if (state.activeTab === 'standings') renderStandingsSection();
      });
    }

    if (playerSearchInput) {
      playerSearchInput.addEventListener('input', function () {
        state.playerSearch = playerSearchInput.value;
        renderPlayersSection();
      });
    }

    var tabMatchesBtn = document.getElementById('tab-matches-btn');
    var tabStandingsBtn = document.getElementById('tab-standings-btn');
    var tabPlayersBtn = document.getElementById('tab-players-btn');

    var matchesTabContent = document.getElementById('tab-content-matches');
    var standingsTabContent = document.getElementById('tab-content-standings');
    var playersTabContent = document.getElementById('tab-content-players');

    function updateMainTabs(target) {
      state.activeTab = target;
      [tabMatchesBtn, tabStandingsBtn, tabPlayersBtn].forEach(function (b) {
        if (!b) return;
        b.classList.remove('bg-blue-700', 'text-white');
        b.classList.add('bg-white', 'text-slate-700');
      });

      if (matchesTabContent) matchesTabContent.classList.add('hidden');
      if (standingsTabContent) standingsTabContent.classList.add('hidden');
      if (playersTabContent) playersTabContent.classList.add('hidden');

      if (target === 'matches') {
        if (tabMatchesBtn) {
          tabMatchesBtn.classList.add('bg-blue-700', 'text-white');
          tabMatchesBtn.classList.remove('bg-white', 'text-slate-700');
        }
        if (matchesTabContent) matchesTabContent.classList.remove('hidden');
        if (!state.matches.length) loadMatches();
      } else if (target === 'standings') {
        if (tabStandingsBtn) {
          tabStandingsBtn.classList.add('bg-blue-700', 'text-white');
          tabStandingsBtn.classList.remove('bg-white', 'text-slate-700');
        }
        if (standingsTabContent) standingsTabContent.classList.remove('hidden');
        if (!state.standings.length) loadStandings();
      } else if (target === 'players') {
        if (tabPlayersBtn) {
          tabPlayersBtn.classList.add('bg-blue-700', 'text-white');
          tabPlayersBtn.classList.remove('bg-white', 'text-slate-700');
        }
        if (playersTabContent) playersTabContent.classList.remove('hidden');
        if (!state.players.length) loadPlayers();
      }
    }

    if (tabMatchesBtn) tabMatchesBtn.addEventListener('click', function () { updateMainTabs('matches'); });
    if (tabStandingsBtn) tabStandingsBtn.addEventListener('click', function () { updateMainTabs('standings'); });
    if (tabPlayersBtn) tabPlayersBtn.addEventListener('click', function () { updateMainTabs('players'); });

    var filterAllBtn = document.getElementById('filter-matches-all');
    var filterSchedBtn = document.getElementById('filter-matches-scheduled');
    var filterFinBtn = document.getElementById('filter-matches-finished');

    function updateMatchFilter(f) {
      state.matchFilter = f;
      [filterAllBtn, filterSchedBtn, filterFinBtn].forEach(function (btn) {
        if (!btn) return;
        btn.classList.remove('bg-blue-700', 'text-white');
        btn.classList.add('bg-slate-100', 'text-slate-700');
      });
      var active = f === 'scheduled' ? filterSchedBtn : (f === 'finished' ? filterFinBtn : filterAllBtn);
      if (active) {
        active.classList.add('bg-blue-700', 'text-white');
        active.classList.remove('bg-slate-100', 'text-slate-700');
      }
      renderMatchesSection();
    }

    if (filterAllBtn) filterAllBtn.addEventListener('click', function () { updateMatchFilter('all'); });
    if (filterSchedBtn) filterSchedBtn.addEventListener('click', function () { updateMatchFilter('scheduled'); });
    if (filterFinBtn) filterFinBtn.addEventListener('click', function () { updateMatchFilter('finished'); });

    var playerPills = document.querySelectorAll('[data-player-sort]');
    playerPills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        state.playerSort = pill.getAttribute('data-player-sort');
        playerPills.forEach(function (p) {
          p.classList.remove('bg-blue-700', 'text-white');
          p.classList.add('bg-slate-100', 'text-slate-700');
        });
        pill.classList.add('bg-blue-700', 'text-white');
        pill.classList.remove('bg-slate-100', 'text-slate-700');
        renderPlayersSection();
      });
    });

    function refreshTab() {
      if (state.activeTab === 'matches') loadMatches();
      else if (state.activeTab === 'standings') loadStandings();
      else if (state.activeTab === 'players') loadPlayers();
    }

    loadMatches();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
