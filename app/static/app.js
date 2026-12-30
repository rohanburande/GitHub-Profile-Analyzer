(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const USERNAME_RE = /^(?!.*--)[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

  const el = {
    themeToggle: document.getElementById("theme-toggle"),
    form: document.getElementById("search-form"),
    input: document.getElementById("username-input"),
    searchBtn: document.getElementById("search-button"),
    buttonLabel: document.querySelector("#search-button .button-label"),
    chips: document.querySelectorAll(".chip[data-username]"),
    errorBanner: document.getElementById("error-banner"),
    errorTitle: document.getElementById("error-title"),
    errorMessage: document.getElementById("error-message"),
    emptyState: document.getElementById("empty-state"),
    loadingState: document.getElementById("loading-state"),
    dashboard: document.getElementById("dashboard"),
    profileCard: document.getElementById("profile-card"),
    profileSummary: document.getElementById("profile-summary"),
    kpiGrid: document.getElementById("kpi-grid"),
    truncationNotice: document.getElementById("truncation-notice"),
    languageSubtitle: document.getElementById("language-subtitle"),
    languagesBody: document.getElementById("languages-body"),
    reposSubtitle: document.getElementById("repos-subtitle"),
    reposList: document.getElementById("repos-list"),
    sortTabs: document.querySelectorAll(".sort-tab[data-sort]"),
    rateLimitInfo: document.getElementById("rate-limit-info"),
  };

  let currentData = null;
  let currentSort = "stars";
  let activeController = null;

  /* ---------- Utilities ---------- */

  function createSvg(viewBox, width, height, paths, className) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);

    paths.forEach((def) => {
      const node = document.createElementNS(SVG_NS, def.tag || "path");
      Object.entries(def.attrs).forEach(([k, v]) => node.setAttribute(k, v));
      svg.appendChild(node);
    });
    return svg;
  }

  function iconStar() {
    return createSvg("0 0 24 24", 14, 14, [
      {
        attrs: {
          d: "M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z",
        },
      },
    ]);
  }

  function iconFork() {
    return createSvg("0 0 24 24", 14, 14, [
      { tag: "circle", attrs: { cx: "12", cy: "18", r: "3" } },
      { tag: "circle", attrs: { cx: "6", cy: "6", r: "3" } },
      { tag: "circle", attrs: { cx: "18", cy: "6", r: "3" } },
      { attrs: { d: "M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9" } },
      { attrs: { d: "M12 12v3" } },
    ]);
  }

  function iconUsers() {
    return createSvg("0 0 24 24", 14, 14, [
      { attrs: { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" } },
      { tag: "circle", attrs: { cx: "9", cy: "7", r: "4" } },
      { attrs: { d: "M22 21v-2a4 4 0 0 0-3-3.87" } },
      { attrs: { d: "M16 3.13a4 4 0 0 1 0 7.75" } },
    ]);
  }

  function iconUserCheck() {
    return createSvg("0 0 24 24", 14, 14, [
      { attrs: { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" } },
      { tag: "circle", attrs: { cx: "9", cy: "7", r: "4" } },
      { attrs: { d: "m16 11 2 2 4-4" } },
    ]);
  }

  function iconBook() {
    return createSvg("0 0 24 24", 14, 14, [
      { attrs: { d: "M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" } },
    ]);
  }

  function iconLocation() {
    return createSvg("0 0 24 24", 14, 14, [
      { attrs: { d: "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" } },
      { tag: "circle", attrs: { cx: "12", cy: "10", r: "3" } },
    ]);
  }

  function iconBuilding() {
    return createSvg("0 0 24 24", 14, 14, [
      { tag: "rect", attrs: { width: "16", height: "20", x: "4", y: "2", rx: "2", ry: "2" } },
      { attrs: { d: "M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" } },
    ]);
  }

  function iconLink() {
    return createSvg("0 0 24 24", 14, 14, [
      { attrs: { d: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" } },
      { attrs: { d: "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" } },
    ]);
  }

  function iconCalendar() {
    return createSvg("0 0 24 24", 14, 14, [
      { tag: "rect", attrs: { width: "18", height: "18", x: "3", y: "4", rx: "2", ry: "2" } },
      { attrs: { d: "M16 2v4M8 2v4M3 10h18" } },
    ]);
  }

  function iconExternal() {
    return createSvg("0 0 24 24", 14, 14, [
      { attrs: { d: "M15 3h6v6M10 14 21 3" } },
      { attrs: { d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" } },
    ]);
  }

  function iconDownload() {
    return createSvg("0 0 24 24", 14, 14, [
      { attrs: { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" } },
      { attrs: { d: "m7 10 5 5 5-5" } },
      { attrs: { d: "M12 15V3" } },
    ]);
  }

  function makeEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function sanitizeUrl(raw) {
    if (!raw || typeof raw !== "string") return null;
    let candidate = raw.trim();
    if (!candidate) return null;
    if (!/^https?:\/\//i.test(candidate)) {
      if (/^[a-zA-Z]+:/.test(candidate)) return null;
      candidate = "https://" + candidate;
    }
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.href;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function formatCompact(num) {
    const value = Number(num) || 0;
    if (value >= 1_000_000) {
      return (value / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
    }
    if (value >= 1_000) {
      return (value / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
    }
    return value.toLocaleString();
  }

  function formatExact(num) {
    return (Number(num) || 0).toLocaleString();
  }

  function formatDate(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function formatMonthYear(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
    });
  }

  function formatRelativeTime(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    const diffMs = Date.now() - date.getTime();
    if (Number.isNaN(diffMs)) return "";
    const days = Math.floor(diffMs / 86_400_000);
    if (days <= 0) return "Updated today";
    if (days === 1) return "Updated yesterday";
    if (days < 30) return `Updated ${days}d ago`;
    const months = Math.floor(days / 30);
    if (months < 12) return `Updated ${months}mo ago`;
    return `Updated ${formatMonthYear(isoString)}`;
  }

  /* ---------- UI State Helpers ---------- */

  function setLoading(isLoading) {
    el.searchBtn.disabled = isLoading;
    el.searchBtn.classList.toggle("is-loading", isLoading);
    el.buttonLabel.textContent = isLoading ? "Analyzing…" : "Analyze Profile";

    if (isLoading) {
      hideError();
      el.emptyState.classList.add("hidden");
      el.dashboard.classList.add("hidden");
      el.loadingState.classList.remove("hidden");
    } else {
      el.loadingState.classList.add("hidden");
    }
  }

  function showError(title, message) {
    el.errorTitle.textContent = title;
    el.errorMessage.textContent = message;
    el.errorBanner.classList.remove("hidden");
    el.dashboard.classList.add("hidden");
    if (!currentData) {
      el.emptyState.classList.remove("hidden");
    }
  }

  function hideError() {
    el.errorBanner.classList.add("hidden");
  }

  /* ---------- Summary & Export Helpers ---------- */

  function formatNameList(names) {
    if (names.length <= 1) return names[0] || "";
    if (names.length === 2) return `${names[0]} and ${names[1]}`;
    return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
  }

  function getMostUsedLanguages(languages) {
    if (!Array.isArray(languages) || languages.length === 0) return [];
    const maxCount = Math.max(...languages.map((lang) => Number(lang.count) || 0));
    if (maxCount <= 0) return [];
    return languages.filter((lang) => (Number(lang.count) || 0) === maxCount);
  }

  function buildProfileSummary(data) {
    const profile = data.profile || {};
    const stats = data.stats || {};
    const topLanguages = getMostUsedLanguages(data.languages);
    const handle = profile.login ? `@${profile.login}` : "this user";
    const scope = stats.is_truncated
      ? `the most recently updated ${formatExact(stats.repos_analyzed)} public repositories`
      : "public repositories";

    if (topLanguages.length === 0) {
      const text =
        (Number(stats.repos_analyzed) || 0) === 0
          ? `${handle} has no public repositories to summarize yet.`
          : `None of ${handle}'s analyzed ${scope} report a primary programming language.`;
      return {
        most_used_languages: [],
        is_tie: false,
        repo_count: 0,
        percentage: 0,
        text,
      };
    }

    const repoCount = Number(topLanguages[0].count) || 0;
    const percentage = Number(topLanguages[0].percentage) || 0;
    const isTie = topLanguages.length > 1;
    const langNames = formatNameList(topLanguages.map((lang) => lang.name));
    const totalWithLang = Number(stats.repos_with_language) || repoCount;
    const repoWord = repoCount === 1 ? "repository" : "repositories";
    const basisNote =
      totalWithLang === 1
        ? "1 repository with a detected language"
        : `${formatExact(totalWithLang)} repositories with a detected language`;

    const text = isTie
      ? `${langNames} are tied as the most frequently used primary programming languages across ${handle}'s ${scope} (${formatExact(repoCount)} ${repoWord} each · ${percentage}% of ${basisNote}).`
      : `${langNames} is the most frequently used primary programming language across ${handle}'s ${scope} (${formatExact(repoCount)} of ${basisNote} · ${percentage}%).`;

    return {
      most_used_languages: topLanguages.map((lang) => ({
        name: lang.name,
        count: repoCount,
        percentage,
        color: lang.color,
      })),
      is_tie: isTie,
      repo_count: repoCount,
      percentage,
      text,
    };
  }

  function buildExportPayload(data) {
    return {
      exported_at: new Date().toISOString(),
      summary: buildProfileSummary(data),
      ...data,
    };
  }

  let exportFeedbackTimer = null;

  function exportProfileJson(button) {
    if (!currentData) return;
    const rawLogin = (currentData.profile && currentData.profile.login) || "user";
    const safeLogin = rawLogin.replace(/[^A-Za-z0-9-]/g, "_") || "user";
    const filename = `github-profile-${safeLogin}.json`;
    const jsonText = JSON.stringify(buildExportPayload(currentData), null, 2);

    const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);

    if (button) {
      const label = button.querySelector(".export-label");
      if (label) label.textContent = "Exported!";
      button.classList.add("is-exported");
      if (exportFeedbackTimer) clearTimeout(exportFeedbackTimer);
      exportFeedbackTimer = setTimeout(() => {
        if (label) label.textContent = "Export JSON";
        button.classList.remove("is-exported");
      }, 1800);
    }
  }

  /* ---------- Rendering ---------- */

  function renderProfile(profile) {
    el.profileCard.innerHTML = "";

    const main = makeEl("div", "profile-main");
    const avatar = makeEl("img", "profile-avatar");
    avatar.src = sanitizeUrl(profile.avatar_url) || "";
    avatar.alt = `${profile.login}'s GitHub avatar`;
    avatar.loading = "eager";
    main.appendChild(avatar);

    const details = makeEl("div", "profile-details");
    const nameRow = makeEl("div", "profile-name-row");
    nameRow.appendChild(makeEl("h2", "profile-name", profile.name || profile.login));
    nameRow.appendChild(makeEl("span", "profile-login", `@${profile.login}`));
    details.appendChild(nameRow);

    if (profile.bio) {
      details.appendChild(makeEl("p", "profile-bio", profile.bio));
    } else {
      details.appendChild(makeEl("p", "profile-bio muted", "No biography provided."));
    }

    const metaList = makeEl("ul", "profile-meta");

    if (profile.company) {
      const li = makeEl("li", "meta-item");
      li.appendChild(iconBuilding());
      li.appendChild(makeEl("span", "", profile.company));
      metaList.appendChild(li);
    }

    if (profile.location) {
      const li = makeEl("li", "meta-item");
      li.appendChild(iconLocation());
      li.appendChild(makeEl("span", "", profile.location));
      metaList.appendChild(li);
    }

    const safeBlog = sanitizeUrl(profile.blog);
    if (safeBlog) {
      const li = makeEl("li", "meta-item");
      li.appendChild(iconLink());
      const a = makeEl("a", "", profile.blog.replace(/^https?:\/\//i, "").replace(/\/$/, ""));
      a.href = safeBlog;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      li.appendChild(a);
      metaList.appendChild(li);
    }

    if (profile.created_at) {
      const li = makeEl("li", "meta-item");
      li.appendChild(iconCalendar());
      li.appendChild(makeEl("span", "", `Joined ${formatMonthYear(profile.created_at)}`));
      li.title = `Account created ${formatDate(profile.created_at)}`;
      metaList.appendChild(li);
    }

    if (metaList.childElementCount > 0) {
      details.appendChild(metaList);
    }

    main.appendChild(details);
    el.profileCard.appendChild(main);

    const actions = makeEl("div", "profile-actions");

    const exportBtn = makeEl("button", "profile-link-btn");
    exportBtn.type = "button";
    exportBtn.title = "Download analyzed profile data as JSON";
    exportBtn.appendChild(iconDownload());
    exportBtn.appendChild(makeEl("span", "export-label", "Export JSON"));
    exportBtn.addEventListener("click", () => exportProfileJson(exportBtn));
    actions.appendChild(exportBtn);

    const safeProfileUrl = sanitizeUrl(profile.html_url);
    if (safeProfileUrl) {
      const linkBtn = makeEl("a", "profile-link-btn");
      linkBtn.href = safeProfileUrl;
      linkBtn.target = "_blank";
      linkBtn.rel = "noopener noreferrer";
      linkBtn.appendChild(makeEl("span", "", "View on GitHub"));
      linkBtn.appendChild(iconExternal());
      actions.appendChild(linkBtn);
    }

    el.profileCard.appendChild(actions);
  }

  function renderProfileSummary(data) {
    el.profileSummary.innerHTML = "";
    const summary = buildProfileSummary(data);

    const content = makeEl("div", "summary-content");
    content.appendChild(makeEl("h2", "summary-heading", "Profile Summary"));
    content.appendChild(makeEl("p", "summary-text", summary.text));
    el.profileSummary.appendChild(content);

    if (summary.most_used_languages.length > 0) {
      const badges = makeEl("div", "summary-badges");
      summary.most_used_languages.forEach((lang) => {
        const badge = makeEl("span", "summary-lang-badge");
        const dot = makeEl("span", "lang-dot");
        dot.style.backgroundColor = lang.color || "#94a3b8";
        badge.appendChild(dot);
        badge.appendChild(makeEl("span", "", lang.name));
        badge.appendChild(
          makeEl(
            "span",
            "summary-lang-meta",
            `${formatExact(lang.count)} · ${lang.percentage}%`
          )
        );
        badges.appendChild(badge);
      });
      el.profileSummary.appendChild(badges);
    }
  }

  function renderKpis(profile, stats) {
    el.kpiGrid.innerHTML = "";
    const items = [
      { label: "Followers", value: profile.followers, icon: iconUsers() },
      { label: "Following", value: profile.following, icon: iconUserCheck() },
      {
        label: "Public Repos",
        value: profile.public_repos,
        icon: iconBook(),
        sub: stats.forked_repos > 0 ? `${formatExact(stats.forked_repos)} forks` : null,
      },
      {
        label: "Total Stars",
        value: stats.total_stars,
        icon: iconStar(),
        sub: stats.is_truncated ? `Across ${stats.repos_analyzed} repos` : null,
      },
      {
        label: "Total Forks",
        value: stats.total_forks,
        icon: iconFork(),
        sub: stats.is_truncated ? `Across ${stats.repos_analyzed} repos` : null,
      },
    ];

    items.forEach((item) => {
      const card = makeEl("article", "card kpi-card");
      const label = makeEl("div", "kpi-label");
      label.appendChild(item.icon);
      label.appendChild(makeEl("span", "", item.label));

      const value = makeEl("div", "kpi-value", formatCompact(item.value));
      value.title = formatExact(item.value);

      card.appendChild(label);
      card.appendChild(value);
      if (item.sub) {
        card.appendChild(makeEl("div", "kpi-sub", item.sub));
      }
      el.kpiGrid.appendChild(card);
    });
  }

  function renderLanguages(languages, stats) {
    el.languagesBody.innerHTML = "";

    if (!languages || languages.length === 0) {
      el.languageSubtitle.textContent = "No primary languages detected";
      el.languagesBody.appendChild(
        makeEl(
          "p",
          "lang-empty-note",
          stats.repos_analyzed === 0
            ? "This user has no public repositories to analyze."
            : "None of the public repositories report a primary programming language."
        )
      );
      return;
    }

    el.languageSubtitle.textContent =
      `Across ${stats.repos_with_language} repo${stats.repos_with_language === 1 ? "" : "s"} with a detected language`;

    const maxSlices = 7;
    const chartData = languages.slice(0, maxSlices).map((lang) => ({ ...lang }));
    if (languages.length > maxSlices) {
      const rest = languages.slice(maxSlices);
      const restCount = rest.reduce((sum, l) => sum + l.count, 0);
      const restPct = Number(
        ((restCount / Math.max(stats.repos_with_language, 1)) * 100).toFixed(1)
      );
      chartData.push({
        name: `Other (${rest.length})`,
        count: restCount,
        percentage: restPct,
        color: "#64748b",
      });
    }

    const wrapper = makeEl("div", "donut-wrapper");
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 180 180");
    svg.setAttribute("class", "donut-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Programming language breakdown chart");

    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    const total = chartData.reduce((sum, d) => sum + d.count, 0);
    let offset = 0;

    const segments = [];
    const rows = [];

    const centerValue = makeEl("div", "donut-center-value", String(languages.length));
    const centerLabel = makeEl(
      "div",
      "donut-center-label",
      languages.length === 1 ? "language" : "languages"
    );

    function highlight(index) {
      segments.forEach((seg, i) => {
        seg.classList.toggle("is-active", i === index);
        seg.classList.toggle("is-dimmed", index !== -1 && i !== index);
      });
      rows.forEach((row, i) => {
        row.classList.toggle("is-active", i === index);
        row.classList.toggle("is-dimmed", index !== -1 && i !== index);
      });
      if (index === -1) {
        centerValue.textContent = String(languages.length);
        centerLabel.textContent = languages.length === 1 ? "language" : "languages";
      } else {
        const item = chartData[index];
        centerValue.textContent = `${item.percentage}%`;
        centerLabel.textContent = item.name;
      }
    }

    chartData.forEach((lang, index) => {
      const fraction = total > 0 ? lang.count / total : 0;
      const dashLength = fraction * circumference;
      const circle = document.createElementNS(SVG_NS, "circle");
      circle.setAttribute("cx", "90");
      circle.setAttribute("cy", "90");
      circle.setAttribute("r", String(radius));
      circle.setAttribute("stroke", lang.color);
      circle.setAttribute("stroke-dasharray", `${dashLength} ${circumference}`);
      circle.setAttribute("stroke-dashoffset", String(-offset));
      circle.setAttribute("class", "donut-segment");
      const title = document.createElementNS(SVG_NS, "title");
      title.textContent = `${lang.name}: ${lang.count} repos (${lang.percentage}%)`;
      circle.appendChild(title);

      circle.addEventListener("mouseenter", () => highlight(index));
      circle.addEventListener("mouseleave", () => highlight(-1));

      offset += dashLength;
      segments.push(circle);
      svg.appendChild(circle);
    });

    const center = makeEl("div", "donut-center");
    center.appendChild(centerValue);
    center.appendChild(centerLabel);

    wrapper.appendChild(svg);
    wrapper.appendChild(center);
    el.languagesBody.appendChild(wrapper);

    const list = makeEl("ul", "lang-list");
    chartData.forEach((lang, index) => {
      const li = makeEl("li", "lang-row");
      const top = makeEl("div", "lang-row-top");

      const nameWrap = makeEl("div", "lang-name-wrap");
      const dot = makeEl("span", "lang-dot");
      dot.style.backgroundColor = lang.color;
      nameWrap.appendChild(dot);
      nameWrap.appendChild(makeEl("span", "lang-name", lang.name));

      const metrics = makeEl(
        "span",
        "lang-metrics",
        `${lang.count} · ${lang.percentage}%`
      );
      top.appendChild(nameWrap);
      top.appendChild(metrics);

      const track = makeEl("div", "lang-bar-track");
      const fill = makeEl("div", "lang-bar-fill");
      fill.style.width = `${Math.max(lang.percentage, 1.5)}%`;
      fill.style.backgroundColor = lang.color;
      track.appendChild(fill);

      li.appendChild(top);
      li.appendChild(track);
      li.addEventListener("mouseenter", () => highlight(index));
      li.addEventListener("mouseleave", () => highlight(-1));

      rows.push(li);
      list.appendChild(li);
    });

    el.languagesBody.appendChild(list);

    if (stats.repos_without_language > 0) {
      el.languagesBody.appendChild(
        makeEl(
          "p",
          "lang-footnote",
          `${stats.repos_without_language} repositor${stats.repos_without_language === 1 ? "y has" : "ies have"} no detected primary language.`
        )
      );
    }
  }

  function getReposForSort(data, sortKey) {
    if (sortKey === "forks") return data.top_by_forks || [];
    if (sortKey === "recent") return data.recently_updated || [];
    return data.top_repositories || [];
  }

  function renderRepositories(data, sortKey) {
    const repos = getReposForSort(data, sortKey);
    el.reposList.innerHTML = "";

    const labels = {
      stars: "Sorted by stars",
      forks: "Sorted by forks",
      recent: "Sorted by most recently updated",
    };
    el.reposSubtitle.textContent =
      repos.length > 0
        ? `Showing top ${repos.length} • ${labels[sortKey] || labels.stars}`
        : "No public repositories found";

    if (repos.length === 0) {
      el.reposList.appendChild(
        makeEl("p", "lang-empty-note", "This user has no public repositories.")
      );
      return;
    }

    repos.forEach((repo) => {
      const card = makeEl("article", "repo-card");

      const head = makeEl("div", "repo-head");
      const safeRepoUrl = sanitizeUrl(repo.html_url);
      const link = makeEl("a", "repo-link", repo.name);
      if (safeRepoUrl) {
        link.href = safeRepoUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      link.title = repo.full_name;
      head.appendChild(link);

      if (repo.fork) {
        head.appendChild(makeEl("span", "repo-badge", "Fork"));
      }
      card.appendChild(head);

      if (repo.description) {
        card.appendChild(makeEl("p", "repo-desc", repo.description));
      } else {
        card.appendChild(makeEl("p", "repo-desc empty", "No description provided."));
      }

      if (Array.isArray(repo.topics) && repo.topics.length > 0) {
        const topicsWrap = makeEl("div", "repo-topics");
        repo.topics.slice(0, 3).forEach((topic) => {
          topicsWrap.appendChild(makeEl("span", "topic-tag", topic));
        });
        card.appendChild(topicsWrap);
      }

      const footer = makeEl("div", "repo-footer");
      if (repo.language) {
        const langStat = makeEl("span", "repo-stat");
        const dot = makeEl("span", "lang-dot");
        dot.style.backgroundColor = repo.language_color || "#94a3b8";
        langStat.appendChild(dot);
        langStat.appendChild(makeEl("span", "", repo.language));
        footer.appendChild(langStat);
      }

      const stars = makeEl("span", "repo-stat");
      stars.title = `${formatExact(repo.stargazers_count)} stars`;
      stars.appendChild(iconStar());
      stars.appendChild(makeEl("span", "", formatCompact(repo.stargazers_count)));
      footer.appendChild(stars);

      const forks = makeEl("span", "repo-stat");
      forks.title = `${formatExact(repo.forks_count)} forks`;
      forks.appendChild(iconFork());
      forks.appendChild(makeEl("span", "", formatCompact(repo.forks_count)));
      footer.appendChild(forks);

      if (repo.updated_at) {
        const updated = makeEl("span", "repo-updated", formatRelativeTime(repo.updated_at));
        updated.title = formatDate(repo.updated_at);
        footer.appendChild(updated);
      }

      card.appendChild(footer);
      el.reposList.appendChild(card);
    });
  }

  function renderRateLimit(rateLimit) {
    if (!rateLimit || rateLimit.remaining === null || rateLimit.remaining === undefined) {
      el.rateLimitInfo.textContent = "";
      return;
    }
    let text = `GitHub API remaining: ${rateLimit.remaining}`;
    if (rateLimit.limit !== null && rateLimit.limit !== undefined) {
      text += ` / ${rateLimit.limit}`;
    }
    if (rateLimit.reset_at) {
      const resetDate = new Date(rateLimit.reset_at);
      if (!Number.isNaN(resetDate.getTime())) {
        text += ` • Resets ${resetDate.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
      }
    }
    el.rateLimitInfo.textContent = text;
  }

  function renderDashboard(data) {
    currentData = data;
    renderProfile(data.profile);
    renderProfileSummary(data);
    renderKpis(data.profile, data.stats);

    if (data.stats.is_truncated) {
      el.truncationNotice.textContent =
        `Note: This account has ${formatExact(data.stats.total_public_repos)} public repositories. ` +
        `Totals and language stats are calculated from the most recently updated ${formatExact(data.stats.repos_analyzed)} repositories to stay within GitHub API rate limits.`;
      el.truncationNotice.classList.remove("hidden");
    } else {
      el.truncationNotice.classList.add("hidden");
    }

    renderLanguages(data.languages, data.stats);
    renderRepositories(data, currentSort);
    renderRateLimit(data.rate_limit);

    el.emptyState.classList.add("hidden");
    el.dashboard.classList.remove("hidden");
  }

  /* ---------- Data Fetching ---------- */

  async function fetchProfile(rawUsername) {
    const username = (rawUsername || "").trim();
    if (!username) {
      showError("Username required", "Please enter a GitHub username to analyze.");
      el.input.focus();
      return;
    }

    if (!USERNAME_RE.test(username)) {
      showError(
        "Invalid username format",
        "GitHub usernames must be 1–39 characters using only letters, numbers, or single internal hyphens."
      );
      el.input.focus();
      return;
    }

    if (activeController) {
      activeController.abort();
    }
    activeController = new AbortController();

    setLoading(true);

    try {
      const response = await fetch(`/api/profile/${encodeURIComponent(username)}`, {
        signal: activeController.signal,
        headers: { Accept: "application/json" },
      });

      let payload = null;
      try {
        payload = await response.json();
      } catch (_) {
        payload = null;
      }

      if (!response.ok) {
        const detail =
          (payload && payload.detail) ||
          "An unexpected error occurred while fetching data from GitHub.";

        if (response.status === 400) {
          showError("Invalid username", detail);
        } else if (response.status === 404) {
          showError("Profile not found", detail);
        } else if (response.status === 429) {
          let message = detail;
          if (payload && payload.reset_at) {
            const dt = new Date(payload.reset_at);
            if (!Number.isNaN(dt.getTime())) {
              message = `GitHub API rate limit reached. Try again after ${dt.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}.`;
            }
          }
          showError("Rate limit exceeded", message);
        } else if (response.status === 503 || response.status === 504) {
          showError("Network issue", detail);
        } else {
          showError(`Request failed (${response.status})`, detail);
        }
        return;
      }

      renderDashboard(payload);
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("user", payload.profile.login);
        window.history.replaceState({}, "", url.toString());
      } catch (_) {}
    } catch (err) {
      if (err && err.name === "AbortError") {
        return;
      }
      showError(
        "Connection error",
        "Could not connect to the analyzer backend. Ensure the server is running and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  /* ---------- Event Wiring ---------- */

  el.themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("gpa-theme", next);
    } catch (_) {}
  });

  el.form.addEventListener("submit", (event) => {
    event.preventDefault();
    fetchProfile(el.input.value);
  });

  el.chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const user = chip.getAttribute("data-username") || "";
      el.input.value = user;
      fetchProfile(user);
    });
  });

  el.sortTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const nextSort = tab.getAttribute("data-sort") || "stars";
      currentSort = nextSort;
      el.sortTabs.forEach((btn) => {
        const isActive = btn === tab;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-selected", String(isActive));
      });
      if (currentData) {
        renderRepositories(currentData, currentSort);
      }
    });
  });

  // Auto-load username from ?user=... query parameter if present.
  try {
    const initialUser = new URLSearchParams(window.location.search).get("user");
    if (initialUser) {
      el.input.value = initialUser;
      fetchProfile(initialUser);
    }
  } catch (_) {}
})();

