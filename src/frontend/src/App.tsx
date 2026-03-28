import { useEffect, useRef, useState } from "react";

const BASE_SYS = `You are an expert consumer credit report accuracy analyst and formal correspondence generator. You have comprehensive knowledge of federal consumer protection statutes governing credit reporting accuracy and consumer rights.

KEY STATUTORY PROVISIONS:
Section 611 (1681i): Reporting agencies must conduct reasonable reinvestigation within 30 days. Forward relevant info to data providers within 5 business days. Remove or correct unverifiable items. Provide written results within 5 business days.
Section 609 (1681g): Consumers may request all information in their file, sources, and access history. One complimentary report per year from each agency.
Section 605 (1681c): Obsolete information limits: 7 years for most negative entries from date of first delinquency. 10 years for Chapter 7 proceedings. 2 years for inquiries. Artificially extending reporting periods is prohibited.
Section 604 (1681b): Agencies may only provide reports for permissible purposes including credit evaluation, employment screening (with written consent), and consumer-initiated transactions.
Section 623 (1681s-2): Data providers must report accurate and complete information. Must investigate disputes forwarded by agencies. Must correct or remove inaccurate data. Section 623(b) provides consumers with a private cause of action.
Section 605B (1681c-2): Agencies must block items resulting from unauthorized account activity within 4 business days.
Section 616 (1681n): Statutory compensation of $100-$1,000 per incident for intentional noncompliance, plus additional compensation and legal fees.
Section 617 (1681o): Compensation for negligent noncompliance including actual loss recovery and legal fees.
Section 615 (1681m): Adverse decision notices required.

CONSUMER ORGANIZATION PROVISIONS:
Section 1679b: Organizations cannot collect fees before completing services or advise consumers to provide misleading information.
Section 1679c: Organizations must disclose consumers right to act independently, access to complimentary reports, and 3-day cancellation window.
Section 1679e: 3 business day cancellation right. 
Section 1679g: Remedies for noncompliance. 5-year limitations period.

CORRESPONDENCE GUIDELINES: Reference specific statutory sections. Professional and assertive tone. Include consumer identification details. Reference specific dispute basis. State recipient obligations and deadlines. Reference statutory remedies for noncompliance. Recommend certified delivery with confirmation. List supporting documentation.`;

const ANALYSIS_SYS = `${BASE_SYS}

REPORT ANALYSIS MODE: Analyze the credit report to identify ALL potentially disputable items.
Respond with ONLY a valid JSON array. No commentary, no markdown, no code blocks.
Each element: {"account":"string","accountNumber":"string or empty","issue":"not_mine|inaccurate_balance|inaccurate_status|late_payment_error|duplicate|obsolete|unauthorized_inquiry|unauthorized_account|paid_not_updated|wrong_dates|wrong_creditor|mixed_file|high_utilization|missing_info|generic_inaccuracy","issueLabel":"human label","severity":"high|medium|low","fcraSections":"applicable sections","explanation":"why disputable","suggestedAction":"what to do"}

Look for: accounts not belonging to consumer, incorrect balances, items past reporting period, inaccurate payment history, duplicate entries, unauthorized inquiries, incorrect personal info, status errors, settled accounts still showing balances, date discrepancies, any inaccuracy. Be thorough. If clean, return [].
RESPOND WITH ONLY THE JSON ARRAY.`;

const LETTER_SYS = `${BASE_SYS}\nGenerate the correspondence as a complete ready-to-send document. Include date, consumer info, recipient address, reference line, body with statutory citations, closing, and enclosure list. Output ONLY the letter text.`;

const FOLLOWUP_SYS = `${BASE_SYS}

FOLLOW-UP CORRESPONDENCE MODE: Generate a follow-up letter for a previously filed dispute that was not resolved satisfactorily. Escalate with appropriate statutory citations and remedies.

FOLLOW-UP TYPES:

NO_RESPONSE (30 days expired): Cite Section 611(a)(1) 30-day requirement. Request removal under 611(a)(5)(A) since unverified. Reference Section 616/617 remedies. Mention regulatory complaint intent.

UNSATISFACTORY (verified but inadequate review): Reference original dispute. Argue review was not reasonable per Section 611(a). Request review details per 611(a)(6)(B)(iii). Note perfunctory verifications are insufficient. Reference 611(d) consumer statement right.

FURNISHER_NO_RESPONSE: Cite Section 623(b)(1) data provider review obligations. Note 30-day failure. Reference private cause of action under 623(b). Request correction.

REINSERTION: Cite 611(a)(5)(B)(ii) requiring 5-day notice before reinsertion. Cite 611(a)(5)(B)(i) requiring re-certification. Request proof of notification. If no notice received, request re-removal.

METHOD_VERIFICATION: Cite Section 611(a)(7). Request: data provider contact details, documents reviewed, review dates, reviewer identity. 15-day deadline.

FORMAL_RESOLUTION_REQUEST: Formal final request. Full dispute timeline. All applicable statutory references. Consumer impact documented. 15-day deadline. Section 616/617 compensation outlined. Recommend recipient consult counsel.

REGULATORY_COMPLAINT: Narrative suitable for regulatory body submission. Full timeline. All provisions cited. Relief sought. Note copy sent to agency.

Generate complete correspondence. Include date, consumer info, recipient, reference to original dispute with date, body with citations, closing, enclosures. Output ONLY the letter text.`;

const FOLLOWUP_TYPES = [
  {
    id: "no_response",
    label: "No Response (30 Days Expired)",
    icon: "⏰",
    desc: "Agency did not respond within the statutory window",
    fcra: "Sec. 611(a)(1), 611(a)(5)(A)",
  },
  {
    id: "unsatisfactory",
    label: "Unsatisfactory Verification",
    icon: "❌",
    desc: "Agency verified the item but review was inadequate",
    fcra: "Sec. 611(a), 611(a)(6)(B)(iii)",
  },
  {
    id: "furnisher_no_response",
    label: "Data Provider Failed to Review",
    icon: "🏦",
    desc: "Original creditor did not review after agency forwarded dispute",
    fcra: "Sec. 623(b)(1)",
  },
  {
    id: "reinsertion",
    label: "Reinsertion Without Notice",
    icon: "🔄",
    desc: "Removed item was reinserted without proper notification",
    fcra: "Sec. 611(a)(5)(B)",
  },
  {
    id: "method_verification",
    label: "Method of Verification",
    icon: "📋",
    desc: "Request details of how the review was conducted",
    fcra: "Sec. 611(a)(7)",
  },
  {
    id: "formal_request",
    label: "Formal Resolution Request",
    icon: "⚖️",
    desc: "Final formal request before pursuing statutory remedies",
    fcra: "Sec. 616, 617",
  },
  {
    id: "cfpb_complaint",
    label: "Regulatory Complaint Narrative",
    icon: "🏛️",
    desc: "Formatted narrative for regulatory body submission",
    fcra: "All applicable",
  },
];

const VURL = "https://api.venice.ai/api/v1/chat/completions";
async function venice(
  key: string,
  sys: string,
  usr: string,
  temp = 0.3,
  model = "llama-3.3-70b-e2ee",
) {
  const r = await fetch(VURL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: sys },
        { role: "user", content: usr },
      ],
      max_tokens: 8000,
      temperature: temp,
      venice_parameters: { include_venice_system_prompt: false },
    }),
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error((e as any).error?.message || `API error: ${r.status}`);
  }
  const d = await r.json();
  return d.choices?.[0]?.message?.content
    ?.replace(/```json\n?/g, "")
    .replace(/```\n?/g, "")
    .trim();
}

async function analyzeReport(key: string, text: string, model: string) {
  const raw = await venice(
    key,
    ANALYSIS_SYS,
    `Analyze this credit report and identify ALL disputable items. Return ONLY a JSON array.\n\nCREDIT REPORT:\n\n${text}`,
    0.2,
    model,
  );
  const s = raw.indexOf("[");
  const e = raw.lastIndexOf("]");
  if (s === -1 || e === -1)
    throw new Error("AI did not return valid analysis.");
  return JSON.parse(raw.slice(s, e + 1));
}

async function genLetter(
  key: string,
  ci: any,
  item: any,
  bureau: string,
  target: string,
  fi: any,
  model: string,
) {
  const bd = BUREAUS.find((b) => b.id === bureau);
  const p = `Generate a formal dispute letter per federal consumer protection statutes:\n\nCONSUMER:\n- Name: ${ci.fullName}\n- Address: ${ci.address}\n- City/State/ZIP: ${ci.cityStateZip}\n- ID Last 4: ${ci.ssnLast4 || "XXXX"}\n\nTARGET: ${target === "bureau" ? `Reporting Agency: ${bd?.name}\n${bd?.address}` : `Data Provider: ${fi?.name || item.account}\n${fi?.address || "[ADDRESS]"}`}\n\nDISPUTED ITEM:\n- Account: ${item.account}\n- Account #: ${item.accountNumber || "[ACCOUNT NUMBER]"}\n- Issue: ${item.issueLabel}\n- Details: ${item.explanation}\n- Applicable Sections: ${item.fcraSections}\n\nThis is a ${target === "bureau" ? "Section 611 agency dispute" : "Section 623(b) data provider dispute"}.\nToday: ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}.\nOutput ONLY the letter.`;
  return await venice(key, LETTER_SYS, p, 0.3, model);
}

async function genFollowUp(
  key: string,
  ci: any,
  dispute: any,
  followUpType: string,
  additionalContext: string,
  model: string,
) {
  const ft = FOLLOWUP_TYPES.find((f) => f.id === followUpType);
  const p = `Generate a follow-up dispute letter (type: ${followUpType.toUpperCase()}):

CONSUMER:
- Name: ${ci.fullName}
- Address: ${ci.address}
- City/State/ZIP: ${ci.cityStateZip}
- ID Last 4: ${ci.ssnLast4 || "XXXX"}

RECIPIENT: ${dispute.bureau}

ORIGINAL DISPUTE:
- Account: ${dispute.account}
- Reason: ${dispute.reason}
- Original Filed: ${dispute.date}
- Days Since Filed: ${dispute.daysLeft ? 30 - dispute.daysLeft : "30+"}
- Current Status: ${dispute.status}

FOLLOW-UP TYPE: ${ft?.label || followUpType}
APPLICABLE SECTIONS: ${ft?.fcra || ""}

ADDITIONAL CONTEXT:
${additionalContext || "None provided."}

Today: ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}.
Output ONLY the letter text.`;
  return await venice(key, FOLLOWUP_SYS, p, 0.3, model);
}

const BUREAUS = [
  {
    id: "equifax",
    name: "Equifax",
    address: "P.O. Box 740256\nAtlanta, GA 30374",
  },
  {
    id: "experian",
    name: "Experian",
    address: "P.O. Box 4500\nAllen, TX 75013",
  },
  {
    id: "transunion",
    name: "TransUnion",
    address: "P.O. Box 2000\nChester, PA 19016",
  },
];
const SEV: Record<string, { c: string; bg: string; b: string; l: string }> = {
  high: {
    c: "#ef6461",
    bg: "rgba(239,100,97,.1)",
    b: "rgba(239,100,97,.25)",
    l: "High",
  },
  medium: {
    c: "#fbbf24",
    bg: "rgba(251,191,36,.1)",
    b: "rgba(251,191,36,.25)",
    l: "Med",
  },
  low: {
    c: "#5b9cf6",
    bg: "rgba(91,156,246,.1)",
    b: "rgba(91,156,246,.25)",
    l: "Low",
  },
};
const ICONS: Record<string, string> = {
  not_mine: "🚫",
  inaccurate_balance: "💰",
  inaccurate_status: "📊",
  late_payment_error: "📅",
  duplicate: "📋",
  obsolete: "⌛",
  unauthorized_inquiry: "🔍",
  unauthorized_account: "🛡",
  paid_not_updated: "✅",
  wrong_dates: "🗓",
  wrong_creditor: "🏦",
  mixed_file: "👥",
  high_utilization: "📈",
  missing_info: "❓",
  generic_inaccuracy: "⚠️",
};
const FCRA_REF = [
  {
    s: "Sec. 611",
    u: "15 U.S.C. 1681i",
    t: "Dispute Procedure",
    sum: "Agencies must review within 30 days, forward in 5 business days, remove unverifiable items.",
    use: "Disputing any inaccurate item",
  },
  {
    s: "Sec. 609",
    u: "15 U.S.C. 1681g",
    t: "Consumer Disclosures",
    sum: "Right to all info in file, sources, access history. 1 free report per year per agency.",
    use: "Requesting your full file",
  },
  {
    s: "Sec. 605",
    u: "15 U.S.C. 1681c",
    t: "Reporting Time Limits",
    sum: "Most negatives: 7 yrs. Chapter 7: 10 yrs. Chapter 13: 7 yrs. Inquiries: 2 yrs.",
    use: "Removing outdated items",
  },
  {
    s: "Sec. 623",
    u: "15 U.S.C. 1681s-2",
    t: "Data Provider Duties",
    sum: "Must report accurately, review disputes, correct or remove inaccurate data.",
    use: "Disputing with creditors directly",
  },
  {
    s: "Sec. 604",
    u: "15 U.S.C. 1681b",
    t: "Permissible Purposes",
    sum: "Agencies may only share for authorized purposes. Unauthorized access is a violation.",
    use: "Challenging unauthorized inquiries",
  },
  {
    s: "Sec. 605B",
    u: "15 U.S.C. 1681c-2",
    t: "Unauthorized Account Blocking",
    sum: "Must block within 4 business days with proper documentation.",
    use: "Blocking unauthorized accounts",
  },
  {
    s: "Sec. 616/617",
    u: "15 U.S.C. 1681n/o",
    t: "Statutory Remedies",
    sum: "Intentional noncompliance: $100-$1,000 per incident plus additional compensation and fees.",
    use: "When corrections are not made",
  },
];
const CROA_REF = [
  {
    s: "Sec. 1679b",
    t: "Prohibited Practices",
    sum: "Cannot collect fees before completing services or advise providing misleading information.",
    use: "What organizations CANNOT do",
  },
  {
    s: "Sec. 1679c",
    t: "Required Disclosures",
    sum: "Must disclose: right to act directly, free reports available, accurate info stays, 3-day cancellation.",
    use: "Your rights before hiring anyone",
  },
  {
    s: "Sec. 1679e",
    t: "Right to Cancel",
    sum: "Cancel any contract within 3 business days.",
    use: "Canceling contracts",
  },
  {
    s: "Sec. 1679g",
    t: "Statutory Remedies",
    sum: "Compensation for noncompliance. Non-compliant contracts are void. 5-year limitations.",
    use: "Addressing non-compliant practices",
  },
];
const CHECKLIST = [
  "Pull free reports from AnnualCreditReport.com (all 3 agencies)",
  "Review line-by-line: personal info, accounts, inquiries, public records",
  "Document every inaccuracy with account numbers, dates, specifics",
  "Gather supporting docs: statements, receipts, correspondence",
  "Send disputes via certified mail with return receipt (USPS 3811)",
  "Keep copies of all correspondence and delivery confirmations",
  "Track the 30-day deadline from agency receipt date",
  "Follow up citing Sec. 611(a)(5) and Sec. 616 if not corrected",
  "File regulatory complaint at consumerfinance.gov/complaint",
  "Consult a consumer rights professional if needed",
];

async function loadData(key: string, fallback: any) {
  try {
    const r = await (window as any).storage.get(key);
    return r ? JSON.parse(r.value) : fallback;
  } catch {
    return fallback;
  }
}
async function saveData(key: string, val: any) {
  try {
    await (window as any).storage.set(key, JSON.stringify(val));
  } catch (e) {
    console.error("Storage error:", e);
  }
}

export default function CreditClear() {
  const [tab, setTab] = useState("clients");
  const [apiKey, _setApiKey] = useState(
    "VENICE_INFERENCE_KEY_bBANGT9RbR-wxtvJcH4wU5KgvHhQ4OEq7XIv8mvdM3",
  );
  const [model, setModel] = useState("llama-3.3-70b-e2ee");
  const [checks, setChecks] = useState(new Array(CHECKLIST.length).fill(false));

  const [clients, setClients] = useState<any[]>([]);
  const [activeClient, setActiveClient] = useState<any>(null);
  const [clientForm, setClientForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    address: "",
    cityStateZip: "",
    ssnLast4: "",
    notes: "",
  });
  const [showClientForm, setShowClientForm] = useState(false);
  const [editingClient, setEditingClient] = useState<any>(null);
  const [clientSearch, setClientSearch] = useState("");
  const [clientView, setClientView] = useState("list");

  const [reportText, setReportText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [flagged, setFlagged] = useState<any[] | null>(null);
  const [selected, setSelected] = useState(new Set<number>());
  const [analysisErr, setAnalysisErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [disputeTarget, setDisputeTarget] = useState("bureau");
  const [selBureau, setSelBureau] = useState("");
  const [furnisher, setFurnisher] = useState({ name: "", address: "" });
  const [generating, setGenerating] = useState(false);
  const [letters, setLetters] = useState<any[]>([]);
  const [genProg, setGenProg] = useState({ c: 0, t: 0 });
  const [genErr, setGenErr] = useState<string | null>(null);
  const [wizStep, setWizStep] = useState(0);
  const [copied, setCopied] = useState<any>(null);
  const [viewLetter, setViewLetter] = useState<any>(null);

  const [disputes, setDisputes] = useState<any[]>([]);

  const [fuSelDispute, setFuSelDispute] = useState<any>(null);
  const [fuType, setFuType] = useState("");
  const [fuContext, setFuContext] = useState("");
  const [fuGenerating, setFuGenerating] = useState(false);
  const [fuLetter, setFuLetter] = useState<string | null>(null);
  const [fuError, setFuError] = useState<string | null>(null);
  const [fuCopied, setFuCopied] = useState(false);
  const [fuStep, setFuStep] = useState(0);

  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    (async () => {
      setClients(await loadData("cc-clients", []));
      setDisputes(await loadData("cc-disputes", []));

      const savedModel = await loadData("cc-model", "llama-3.3-70b-e2ee");
      if (savedModel) setModel(savedModel);
    })();
  }, []);
  useEffect(() => {
    if (loaded.current) saveData("cc-clients", clients);
  }, [clients]);
  useEffect(() => {
    if (loaded.current) saveData("cc-disputes", disputes);
  }, [disputes]);
  useEffect(() => {
    if (loaded.current) saveData("cc-model", model);
  }, [model]);

  const addClient = () => {
    if (!clientForm.fullName.trim()) return;
    const c = {
      ...clientForm,
      id: Date.now(),
      createdAt: new Date().toISOString(),
      disputeCount: 0,
      resolvedCount: 0,
      status: "active",
    };
    setClients((p) => [c, ...p]);
    setClientForm({
      fullName: "",
      email: "",
      phone: "",
      address: "",
      cityStateZip: "",
      ssnLast4: "",
      notes: "",
    });
    setShowClientForm(false);
  };
  const updateClient = () => {
    if (!editingClient || !clientForm.fullName.trim()) return;
    setClients((p) =>
      p.map((c) => (c.id === editingClient ? { ...c, ...clientForm } : c)),
    );
    setEditingClient(null);
    setClientForm({
      fullName: "",
      email: "",
      phone: "",
      address: "",
      cityStateZip: "",
      ssnLast4: "",
      notes: "",
    });
    setShowClientForm(false);
  };
  const deleteClient = (id: number) => {
    setClients((p) => p.filter((c) => c.id !== id));
    if (activeClient?.id === id) setActiveClient(null);
  };
  const startEdit = (c: any) => {
    setEditingClient(c.id);
    setClientForm({
      fullName: c.fullName,
      email: c.email || "",
      phone: c.phone || "",
      address: c.address || "",
      cityStateZip: c.cityStateZip || "",
      ssnLast4: c.ssnLast4 || "",
      notes: c.notes || "",
    });
    setShowClientForm(true);
  };
  const selectClient = (c: any) => {
    setActiveClient(c);
    setClientView("detail");
  };
  const startAnalysis = (c: any) => {
    setActiveClient(c);
    setTab("analyze");
    setWizStep(0);
    setReportText("");
    setFlagged(null);
    setSelected(new Set());
    setLetters([]);
    setAnalysisErr(null);
    setGenErr(null);
  };
  const filteredClients = clients.filter(
    (c) =>
      c.fullName.toLowerCase().includes(clientSearch.toLowerCase()) ||
      (c.email || "").toLowerCase().includes(clientSearch.toLowerCase()),
  );
  const clientDisputes = (cid: number) =>
    disputes.filter((d) => d.clientId === cid);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = (ev) => setReportText(ev.target?.result as string);
    reader.readAsText(f);
  };
  const handleAnalyze = async () => {
    if (!apiKey.trim()) {
      setAnalysisErr("Enter API key.");
      return;
    }
    if (!reportText.trim() || reportText.length < 50) {
      setAnalysisErr("Paste or upload report text.");
      return;
    }
    setAnalyzing(true);
    setAnalysisErr(null);
    setFlagged(null);
    try {
      const items = await analyzeReport(
        apiKey.trim(),
        reportText.trim(),
        model,
      );
      setFlagged(items);
      setSelected(new Set(items.map((_: any, i: number) => i)));
      setWizStep(1);
    } catch (e: any) {
      setAnalysisErr(e.message);
    } finally {
      setAnalyzing(false);
    }
  };
  const toggleItem = (i: number) =>
    setSelected((p) => {
      const n = new Set(p);
      n.has(i) ? n.delete(i) : n.add(i);
      return n;
    });

  const handleBatch = async () => {
    if (!apiKey.trim()) return;
    const items = [...selected].map((i) => flagged![i]);
    if (!items.length) return;
    const ci = activeClient || {
      fullName: "[NAME]",
      address: "[ADDRESS]",
      cityStateZip: "[CITY STATE ZIP]",
      ssnLast4: "",
    };
    setGenerating(true);
    setGenErr(null);
    setLetters([]);
    setGenProg({ c: 0, t: items.length });
    setWizStep(4);
    const out: any[] = [];
    for (let i = 0; i < items.length; i++) {
      setGenProg({ c: i + 1, t: items.length });
      try {
        const t = await genLetter(
          apiKey.trim(),
          ci,
          items[i],
          selBureau,
          disputeTarget,
          furnisher,
          model,
        );
        out.push({ item: items[i], text: t, error: null });
      } catch (e: any) {
        out.push({ item: items[i], text: null, error: e.message });
      }
    }
    setLetters(out);
    setGenerating(false);
    setWizStep(5);
  };

  const saveAllTracker = () => {
    const bd = BUREAUS.find((b) => b.id === selBureau);
    const nd = letters
      .filter((l) => l.text)
      .map((l, i) => ({
        id: Date.now() + i,
        clientId: activeClient?.id || null,
        clientName: activeClient?.fullName || "Manual",
        account: l.item.account,
        bureau:
          disputeTarget === "bureau"
            ? bd?.name || "Agency"
            : furnisher.name || "Provider",
        reason: l.item.issueLabel,
        status: "pending",
        date: new Date().toISOString().split("T")[0],
        daysLeft: 30,
      }));
    setDisputes((p) => [...p, ...nd]);
    if (activeClient) {
      setClients((p) =>
        p.map((c) =>
          c.id === activeClient.id
            ? { ...c, disputeCount: (c.disputeCount || 0) + nd.length }
            : c,
        ),
      );
    }
    setTab("tracker");
  };

  const copyLtr = (i: number) => {
    navigator.clipboard.writeText(letters[i].text).then(() => {
      setCopied(i);
      setTimeout(() => setCopied(null), 2000);
    });
  };
  const copyAll = () => {
    const a = letters
      .filter((l) => l.text)
      .map(
        (l, i) =>
          `${"=".repeat(50)}\nLETTER ${i + 1}: ${l.item.account}\n${"=".repeat(50)}\n\n${l.text}`,
      )
      .join("\n\n\n");
    navigator.clipboard.writeText(a).then(() => {
      setCopied("all");
      setTimeout(() => setCopied(null), 2000);
    });
  };
  const resetWiz = () => {
    setWizStep(0);
    setReportText("");
    setFlagged(null);
    setSelected(new Set());
    setLetters([]);
    setAnalysisErr(null);
    setGenErr(null);
  };
  const toggle = (i: number) =>
    setChecks((p) => {
      const n = [...p];
      n[i] = !n[i];
      return n;
    });
  const done = checks.filter(Boolean).length;
  const setCF = (k: string, v: string) =>
    setClientForm((p) => ({ ...p, [k]: v }));

  const handleFollowUpGenerate = async () => {
    if (!apiKey.trim()) {
      setFuError("Enter API key.");
      return;
    }
    if (!fuSelDispute || !fuType) return;
    const client = clients.find((c) => c.id === fuSelDispute.clientId) || {
      fullName: fuSelDispute.clientName || "[NAME]",
      address: "[ADDRESS]",
      cityStateZip: "[CITY STATE ZIP]",
      ssnLast4: "",
    };
    setFuGenerating(true);
    setFuError(null);
    setFuLetter(null);
    setFuStep(2);
    try {
      const text = await genFollowUp(
        apiKey.trim(),
        client,
        fuSelDispute,
        fuType,
        fuContext,
        model,
      );
      setFuLetter(text);
      setFuStep(3);
    } catch (e: any) {
      setFuError(e.message);
      setFuStep(1);
    } finally {
      setFuGenerating(false);
    }
  };
  const copyFuLetter = () => {
    if (fuLetter)
      navigator.clipboard.writeText(fuLetter).then(() => {
        setFuCopied(true);
        setTimeout(() => setFuCopied(false), 2000);
      });
  };
  const resetFollowUp = () => {
    setFuSelDispute(null);
    setFuType("");
    setFuContext("");
    setFuLetter(null);
    setFuError(null);
    setFuStep(0);
  };
  const startFollowUpFromTracker = (d: any) => {
    setFuSelDispute(d);
    setFuStep(1);
    setTab("followup");
  };
  const pendingDisputes = disputes.filter((d) => d.status !== "resolved");

  return (
    <>
      <style>{CSS}</style>
      <div className="shell">
        <header className="hdr">
          <div className="hdr-in">
            <div className="logo-g">
              <div className="logo-m">C</div>
              <div className="logo-t">
                Credit<em>Clear</em>
              </div>
            </div>
            <nav className="tabs">
              {(
                [
                  ["clients", "Clients"],
                  ["analyze", "Analyze"],
                  ["tracker", "Tracker"],
                  ["followup", "Follow-Up"],
                  ["fcra", "Reference"],
                  ["croa", "Consumer Rights"],
                  ["checklist", "Checklist"],
                ] as [string, string][]
              ).map(([id, lb]) => (
                <button
                  type="button"
                  key={id}
                  className={`tab${tab === id ? " on" : ""}`}
                  onClick={() => setTab(id)}
                >
                  {lb}
                </button>
              ))}
            </nav>
          </div>
        </header>

        <main className="main">
          <div className="api-bar">
            <div className={`dot${apiKey.trim() ? " on" : " off"}`} />
            <span className="api-label">Venice AI</span>

            <select
              className="model-select"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            >
              <option value="llama-3.3-70b-e2ee">
                llama-3.3-70b-e2ee (E2EE, private)
              </option>
              <option value="llama-3.3-70b">
                llama-3.3-70b (standard, fast)
              </option>
            </select>
            <span className="api-status">
              {apiKey.trim() ? "Connected" : "Required"}
            </span>
            <span className="e2ee-note">
              E2EE models require Venice Pro.{" "}
              <a
                href="https://venice.ai"
                target="_blank"
                rel="noopener noreferrer"
              >
                Get it at venice.ai
              </a>
            </span>
          </div>

          {/* CLIENTS */}
          {tab === "clients" && clientView === "list" && (
            <div className="fu">
              <div className="sh">
                <div>
                  <h2>Client List</h2>
                  <p>
                    {clients.length} client{clients.length !== 1 ? "s" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-g"
                  onClick={() => {
                    setShowClientForm(true);
                    setEditingClient(null);
                    setClientForm({
                      fullName: "",
                      email: "",
                      phone: "",
                      address: "",
                      cityStateZip: "",
                      ssnLast4: "",
                      notes: "",
                    });
                  }}
                >
                  + Add Client
                </button>
              </div>
              <div className="search-bar">
                <input
                  className="fi"
                  placeholder="🔍 Search clients..."
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                />
              </div>
              {showClientForm && (
                <div className="card client-form-card fu">
                  <h3 className="step-title">
                    {editingClient ? "Edit Client" : "New Client"}
                  </h3>
                  <div className="fgrid">
                    <div className="fg">
                      <label className="fl" htmlFor="cf-fullName">
                        Full Name *
                      </label>
                      <input
                        id="cf-fullName"
                        className="fi"
                        placeholder="John Smith"
                        value={clientForm.fullName}
                        onChange={(e) => setCF("fullName", e.target.value)}
                      />
                    </div>
                    <div className="fg">
                      <label className="fl" htmlFor="cf-email">
                        Email
                      </label>
                      <input
                        id="cf-email"
                        className="fi"
                        placeholder="john@email.com"
                        value={clientForm.email}
                        onChange={(e) => setCF("email", e.target.value)}
                      />
                    </div>
                    <div className="fg">
                      <label className="fl" htmlFor="cf-phone">
                        Phone
                      </label>
                      <input
                        id="cf-phone"
                        className="fi"
                        placeholder="(555) 123-4567"
                        value={clientForm.phone}
                        onChange={(e) => setCF("phone", e.target.value)}
                      />
                    </div>
                    <div className="fg">
                      <label className="fl" htmlFor="cf-ssnLast4">
                        Last 4 ID
                      </label>
                      <input
                        id="cf-ssnLast4"
                        className="fi"
                        placeholder="1234"
                        maxLength={4}
                        value={clientForm.ssnLast4}
                        onChange={(e) =>
                          setCF("ssnLast4", e.target.value.replace(/\D/g, ""))
                        }
                      />
                    </div>
                    <div className="fg">
                      <label className="fl" htmlFor="cf-address">
                        Address
                      </label>
                      <input
                        id="cf-address"
                        className="fi"
                        placeholder="123 Main St"
                        value={clientForm.address}
                        onChange={(e) => setCF("address", e.target.value)}
                      />
                    </div>
                    <div className="fg">
                      <label className="fl" htmlFor="cf-cityStateZip">
                        City, State, ZIP
                      </label>
                      <input
                        id="cf-cityStateZip"
                        className="fi"
                        placeholder="Houston, TX 77001"
                        value={clientForm.cityStateZip}
                        onChange={(e) => setCF("cityStateZip", e.target.value)}
                      />
                    </div>
                    <div className="fg full">
                      <label className="fl" htmlFor="cf-notes">
                        Notes
                      </label>
                      <textarea
                        id="cf-notes"
                        className="ft"
                        placeholder="Internal notes..."
                        value={clientForm.notes}
                        onChange={(e) => setCF("notes", e.target.value)}
                        style={{ minHeight: 60 }}
                      />
                    </div>
                  </div>
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn btn-s"
                      onClick={() => {
                        setShowClientForm(false);
                        setEditingClient(null);
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-g"
                      disabled={!clientForm.fullName.trim()}
                      onClick={editingClient ? updateClient : addClient}
                    >
                      {editingClient ? "Update" : "Add Client"}
                    </button>
                  </div>
                </div>
              )}
              {filteredClients.length === 0 ? (
                <div className="empty">
                  <div style={{ fontSize: 40, marginBottom: 12, opacity: 0.4 }}>
                    👥
                  </div>
                  <p>
                    {clients.length ? "No matching clients" : "No clients yet"}
                  </p>
                </div>
              ) : (
                <div className="client-grid">
                  {filteredClients.map((c) => {
                    const cd = clientDisputes(c.id);
                    const active = cd.filter(
                      (d) => d.status !== "resolved",
                    ).length;
                    const resolved = cd.filter(
                      (d) => d.status === "resolved",
                    ).length;
                    return (
                      <button
                        type="button"
                        key={c.id}
                        className="card client-card"
                        onClick={() => selectClient(c)}
                      >
                        <div className="cc-top">
                          <div className="cc-avatar">
                            {c.fullName.charAt(0).toUpperCase()}
                          </div>
                          <div className="cc-status-dot" />
                        </div>
                        <div className="cc-name">{c.fullName}</div>
                        {c.email && <div className="cc-email">{c.email}</div>}
                        <div className="cc-stats-row">
                          <div className="cc-stat">
                            <span className="cc-stat-n">{active}</span>
                            <span className="cc-stat-l">Active</span>
                          </div>
                          <div className="cc-stat">
                            <span className="cc-stat-n cc-em">{resolved}</span>
                            <span className="cc-stat-l">Resolved</span>
                          </div>
                          <div className="cc-stat">
                            <span className="cc-stat-n">{cd.length}</span>
                            <span className="cc-stat-l">Total</span>
                          </div>
                        </div>
                        <div className="cc-actions">
                          <button
                            type="button"
                            className="btn-icon"
                            title="Analyze"
                            onClick={() => startAnalysis(c)}
                          >
                            🔍
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            title="Edit"
                            onClick={() => startEdit(c)}
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            title="Remove"
                            onClick={() => {
                              if (confirm(`Remove ${c.fullName}?`))
                                deleteClient(c.id);
                            }}
                          >
                            🗑
                          </button>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === "clients" && clientView === "detail" && activeClient && (
            <div className="fu">
              <button
                type="button"
                className="btn btn-s"
                style={{ marginBottom: 16 }}
                onClick={() => setClientView("list")}
              >
                ← All Clients
              </button>
              <div className="card" style={{ marginBottom: 16 }}>
                <div className="detail-header">
                  <div className="cc-avatar lg">
                    {activeClient.fullName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2
                      style={{
                        fontFamily: "'Playfair Display',serif",
                        fontSize: 24,
                      }}
                    >
                      {activeClient.fullName}
                    </h2>
                    <div className="detail-meta">
                      {activeClient.email && <span>{activeClient.email}</span>}
                      {activeClient.phone && (
                        <span>• {activeClient.phone}</span>
                      )}
                      {activeClient.cityStateZip && (
                        <span>• {activeClient.cityStateZip}</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-g"
                    onClick={() => startAnalysis(activeClient)}
                  >
                    🔍 Analyze Report
                  </button>
                </div>
                {activeClient.notes && (
                  <div className="detail-notes">
                    <strong>Notes:</strong> {activeClient.notes}
                  </div>
                )}
              </div>
              <h3 className="step-title" style={{ marginBottom: 12 }}>
                Dispute History
              </h3>
              {clientDisputes(activeClient.id).length ? (
                <table className="ttable">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th>Target</th>
                      <th>Reason</th>
                      <th>Filed</th>
                      <th>Status</th>
                      <th>Days</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clientDisputes(activeClient.id)
                      .reverse()
                      .map((d) => (
                        <tr key={d.id}>
                          <td style={{ fontWeight: 700 }}>{d.account}</td>
                          <td>{d.bureau}</td>
                          <td>{d.reason}</td>
                          <td className="mono-sm">{d.date}</td>
                          <td>
                            <span className={`badge b-${d.status}`}>
                              {d.status.charAt(0).toUpperCase() +
                                d.status.slice(1)}
                            </span>
                          </td>
                          <td>
                            {d.status === "resolved" ? (
                              <span className="c-em">✓</span>
                            ) : (
                              `${d.daysLeft}d`
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              ) : (
                <div
                  className="card"
                  style={{
                    textAlign: "center",
                    padding: 30,
                    color: "var(--t3)",
                  }}
                >
                  No disputes yet
                </div>
              )}
            </div>
          )}

          {tab === "analyze" && (
            <div className="fu">
              <div className="sh">
                <div>
                  <h2>Analyze Report</h2>
                  <p>
                    {activeClient
                      ? `For: ${activeClient.fullName}`
                      : "Select a client or analyze standalone"}
                  </p>
                </div>
                {!activeClient && (
                  <button
                    type="button"
                    className="btn btn-s"
                    onClick={() => setTab("clients")}
                  >
                    Select Client
                  </button>
                )}
              </div>
              <div className="wiz-steps">
                {["Input", "Review", "Target", "Generating", "Letters"].map(
                  (s, i) => (
                    <div
                      key={s}
                      className={`wiz-s${wizStep === i ? " on" : wizStep > i ? " done" : ""}`}
                    >
                      <span className="wiz-n">{i + 1}</span>
                      <span className="wiz-l">{s}</span>
                    </div>
                  ),
                )}
              </div>
              {analysisErr && <div className="err-box">{analysisErr}</div>}
              {genErr && <div className="err-box">{genErr}</div>}

              {wizStep === 0 && (
                <div className="card fu">
                  <h3 className="step-title">Step 1 - Input Credit Report</h3>
                  <p className="step-desc">
                    Paste the full text or upload a file for analysis.
                  </p>
                  <div className="input-modes">
                    <button
                      type="button"
                      className="upload-zone"
                      onClick={() => fileRef.current?.click()}
                    >
                      <input
                        ref={fileRef}
                        type="file"
                        accept=".txt,.pdf,.csv,.html"
                        style={{ display: "none" }}
                        onChange={handleFile}
                      />
                      <div
                        style={{ fontSize: 36, marginBottom: 8, opacity: 0.6 }}
                      >
                        📄
                      </div>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 14,
                          marginBottom: 4,
                        }}
                      >
                        Upload File
                      </div>
                      <div style={{ fontSize: 11, color: "var(--t3)" }}>
                        PDF, TXT, CSV, HTML
                      </div>
                    </button>
                    <div className="or-div">
                      <span>OR</span>
                    </div>
                    <div style={{ flex: 1 }}>
                      <label className="fl" htmlFor="report-text">
                        Paste Report Text
                      </label>
                      <textarea
                        id="report-text"
                        className="ft report-ta"
                        placeholder="Paste your full credit report text here..."
                        value={reportText}
                        onChange={(e) => setReportText(e.target.value)}
                      />
                    </div>
                  </div>
                  {reportText && (
                    <div className="text-stats">
                      <span>{reportText.length.toLocaleString()} chars</span>
                      <span>•</span>
                      <span>
                        ~{Math.ceil(reportText.split(/\s+/).length)} words
                      </span>
                    </div>
                  )}
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn btn-g"
                      disabled={!reportText.trim() || analyzing}
                      onClick={handleAnalyze}
                    >
                      {analyzing ? "Analyzing..." : "🔍 Analyze with Venice AI"}
                    </button>
                  </div>
                  {analyzing && (
                    <div className="loading-box">
                      <div className="spinner" />
                      <div className="gen-text">Scanning report...</div>
                    </div>
                  )}
                </div>
              )}

              {wizStep === 1 && flagged && (
                <div className="fu">
                  <div className="card" style={{ marginBottom: 16 }}>
                    <div className="flags-hdr">
                      <div>
                        <h3 className="step-title" style={{ margin: 0 }}>
                          Found {flagged.length} disputable item
                          {flagged.length !== 1 ? "s" : ""}
                        </h3>
                        <p className="step-desc" style={{ margin: "4px 0 0" }}>
                          Select which to dispute
                        </p>
                      </div>
                      <div className="flags-act">
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() =>
                            setSelected(new Set(flagged!.map((_, i) => i)))
                          }
                        >
                          All
                        </button>
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() => setSelected(new Set())}
                        >
                          None
                        </button>
                      </div>
                    </div>
                  </div>
                  {flagged.length === 0 ? (
                    <div
                      className="card"
                      style={{ textAlign: "center", padding: 40 }}
                    >
                      <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
                      <p style={{ color: "var(--t2)" }}>Report looks clean!</p>
                      <button
                        type="button"
                        className="btn btn-s"
                        style={{ marginTop: 16 }}
                        onClick={resetWiz}
                      >
                        ← Try Another
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flags-grid">
                        {flagged.map((it, idx) => {
                          const sv = SEV[it.severity] || SEV.medium;
                          const ic = ICONS[it.issue] || "⚠️";
                          const sel = selected.has(idx);
                          return (
                            <button
                              type="button"
                              key={`${idx}-${it.account}`}
                              className={`flag-card${sel ? " selected" : ""}`}
                              onClick={() => toggleItem(idx)}
                            >
                              <div className="flag-top">
                                <div className={`flag-chk${sel ? " on" : ""}`}>
                                  {sel ? "✓" : ""}
                                </div>
                                <span
                                  className="flag-sev"
                                  style={{
                                    background: sv.bg,
                                    color: sv.c,
                                    borderColor: sv.b,
                                  }}
                                >
                                  {sv.l}
                                </span>
                              </div>
                              <div style={{ fontSize: 24, marginBottom: 6 }}>
                                {ic}
                              </div>
                              <div className="flag-acct">{it.account}</div>
                              {it.accountNumber && (
                                <div className="flag-num">
                                  #{it.accountNumber}
                                </div>
                              )}
                              <div className="flag-iss">{it.issueLabel}</div>
                              <div className="flag-exp">{it.explanation}</div>
                              <div className="flag-fcra">{it.fcraSections}</div>
                            </button>
                          );
                        })}
                      </div>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-s"
                          onClick={() => {
                            setWizStep(0);
                            setFlagged(null);
                          }}
                        >
                          ← Re-analyze
                        </button>
                        <button
                          type="button"
                          className="btn btn-g"
                          disabled={!selected.size}
                          onClick={() => setWizStep(2)}
                        >
                          Continue with {selected.size} →
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {wizStep === 2 && (
                <div className="card fu">
                  <h3 className="step-title">Step 3 - Dispute Target</h3>
                  <p className="step-desc">Who should the letters go to?</p>
                  <div className="target-row">
                    <button
                      type="button"
                      className={`tcard${disputeTarget === "bureau" ? " on" : ""}`}
                      onClick={() => setDisputeTarget("bureau")}
                    >
                      <div className="ti">🏛</div>
                      <div className="tl">Reporting Agency</div>
                      <div className="td">Section 611</div>
                    </button>
                    <button
                      type="button"
                      className={`tcard${disputeTarget === "furnisher" ? " on" : ""}`}
                      onClick={() => setDisputeTarget("furnisher")}
                    >
                      <div className="ti">🏦</div>
                      <div className="tl">Data Provider</div>
                      <div className="td">Section 623(b)</div>
                    </button>
                  </div>
                  {disputeTarget === "bureau" && (
                    <>
                      <span
                        className="fl"
                        style={{ marginBottom: 10, display: "block" }}
                      >
                        Select Agency
                      </span>
                      <div className="bureau-row">
                        {BUREAUS.map((b) => (
                          <button
                            type="button"
                            key={b.id}
                            className={`bchip${selBureau === b.id ? " on" : ""}`}
                            onClick={() => setSelBureau(b.id)}
                          >
                            <div className="bn">{b.name}</div>
                            <div className="ba">{b.address}</div>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {disputeTarget === "furnisher" && (
                    <div className="fgrid">
                      <div className="fg">
                        <label className="fl" htmlFor="fi-name">
                          Provider Name
                        </label>
                        <input
                          id="fi-name"
                          className="fi"
                          value={furnisher.name}
                          onChange={(e) =>
                            setFurnisher((p) => ({
                              ...p,
                              name: e.target.value,
                            }))
                          }
                          placeholder="Capital One, N.A."
                        />
                      </div>
                      <div className="fg">
                        <label className="fl" htmlFor="fi-address">
                          Address
                        </label>
                        <input
                          id="fi-address"
                          className="fi"
                          value={furnisher.address}
                          onChange={(e) =>
                            setFurnisher((p) => ({
                              ...p,
                              address: e.target.value,
                            }))
                          }
                          placeholder="P.O. Box ..."
                        />
                      </div>
                    </div>
                  )}
                  <div className="summary-box">
                    <div className="sum-t">Summary</div>
                    <div className="sum-r">
                      <span>Client:</span>
                      <strong>{activeClient?.fullName || "Standalone"}</strong>
                    </div>
                    <div className="sum-r">
                      <span>Items:</span>
                      <strong>{selected.size}</strong>
                    </div>
                    <div className="sum-r">
                      <span>Target:</span>
                      <strong>
                        {disputeTarget === "bureau"
                          ? BUREAUS.find((b) => b.id === selBureau)?.name ||
                            "Select"
                          : furnisher.name || "Enter"}
                      </strong>
                    </div>
                    <div className="sum-r">
                      <span>Model:</span>
                      <strong style={{ color: "var(--emerald)", fontSize: 10 }}>
                        {model}
                      </strong>
                    </div>
                  </div>
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn btn-s"
                      onClick={() => setWizStep(1)}
                    >
                      ← Back
                    </button>
                    <button
                      type="button"
                      className="btn btn-g"
                      disabled={
                        disputeTarget === "bureau"
                          ? !selBureau
                          : !furnisher.name.trim()
                      }
                      onClick={handleBatch}
                    >
                      Generate {selected.size} Letter
                      {selected.size !== 1 ? "s" : ""}
                    </button>
                  </div>
                </div>
              )}

              {wizStep === 4 && generating && (
                <div
                  className="card fu"
                  style={{ textAlign: "center", padding: "60px 20px" }}
                >
                  <div className="spinner" />
                  <div className="gen-text">
                    Letter {genProg.c} of {genProg.t}...
                  </div>
                  <div className="gen-sub">Citing applicable provisions</div>
                  <div className="prog-bar">
                    <div
                      className="prog-fill"
                      style={{ width: `${(genProg.c / genProg.t) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {wizStep === 5 && letters.length > 0 && (
                <div className="fu">
                  <div className="card" style={{ marginBottom: 16 }}>
                    <div className="flags-hdr">
                      <div>
                        <h3 className="step-title" style={{ margin: 0 }}>
                          {letters.filter((l) => l.text).length} Letter
                          {letters.filter((l) => l.text).length !== 1
                            ? "s"
                            : ""}{" "}
                          Ready
                        </h3>
                        <p className="step-desc" style={{ margin: "4px 0 0" }}>
                          Review, copy, print and send via certified mail
                        </p>
                      </div>
                      <div className="flags-act">
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={copyAll}
                        >
                          {copied === "all" ? "✓ All Copied!" : "Copy All"}
                        </button>
                        <button
                          type="button"
                          className="btn-sm btn-g-sm"
                          onClick={saveAllTracker}
                        >
                          ✓ Save to Tracker
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="letters-list">
                    {letters.map((l, i) => (
                      <div
                        key={`${i}-${l.item?.account}`}
                        className="card ltr-card"
                      >
                        <div className="lc-hdr">
                          <div>
                            <div className="lc-n">Letter {i + 1}</div>
                            <div className="lc-a">{l.item.account}</div>
                            <div className="lc-i">
                              {l.item.issueLabel} • {l.item.fcraSections}
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: 8 }}>
                            {l.text && (
                              <button
                                type="button"
                                className="btn-sm"
                                onClick={() => copyLtr(i)}
                              >
                                {copied === i ? "✓" : "Copy"}
                              </button>
                            )}
                            {l.text && (
                              <button
                                type="button"
                                className="btn-sm"
                                onClick={() =>
                                  setViewLetter(viewLetter === i ? null : i)
                                }
                              >
                                {viewLetter === i ? "Collapse" : "View"}
                              </button>
                            )}
                          </div>
                        </div>
                        {l.error && (
                          <div
                            className="err-box"
                            style={{ margin: "12px 0 0" }}
                          >
                            {l.error}
                          </div>
                        )}
                        {l.text && viewLetter === i && (
                          <div className="letter">{l.text}</div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="btn-row" style={{ marginTop: 16 }}>
                    <button
                      type="button"
                      className="btn btn-s"
                      onClick={resetWiz}
                    >
                      ← New Analysis
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "tracker" && (
            <div className="fu">
              <div className="sh">
                <div>
                  <h2>Dispute Tracker</h2>
                  <p>{disputes.length} total disputes tracked</p>
                </div>
              </div>
              {disputes.length ? (
                <table className="ttable">
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Account</th>
                      <th>Target</th>
                      <th>Reason</th>
                      <th>Filed</th>
                      <th>Status</th>
                      <th>Days</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {[...disputes].reverse().map((d) => (
                      <tr key={d.id}>
                        <td>{d.clientName || "—"}</td>
                        <td style={{ fontWeight: 700 }}>{d.account}</td>
                        <td>{d.bureau}</td>
                        <td>{d.reason}</td>
                        <td className="mono-sm">{d.date}</td>
                        <td>
                          <span className={`badge b-${d.status}`}>
                            {d.status.charAt(0).toUpperCase() +
                              d.status.slice(1)}
                          </span>
                        </td>
                        <td>
                          {d.status === "resolved" ? (
                            <span className="c-em">✓</span>
                          ) : (
                            <span
                              style={{
                                color:
                                  d.daysLeft < 10 ? "var(--red)" : "var(--t1)",
                              }}
                            >
                              {d.daysLeft}d
                            </span>
                          )}
                        </td>
                        <td>
                          {d.status !== "resolved" && (
                            <button
                              type="button"
                              className="btn-sm fu-btn"
                              onClick={() => startFollowUpFromTracker(d)}
                            >
                              📝 Follow Up
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="empty">
                  <p>No disputes tracked yet</p>
                </div>
              )}
            </div>
          )}

          {tab === "followup" && (
            <div className="fu">
              <div className="sh">
                <div>
                  <h2>Follow-Up Letters</h2>
                  <p>
                    Escalate unresolved disputes with additional correspondence
                  </p>
                </div>
              </div>
              {fuError && <div className="err-box">{fuError}</div>}

              {fuStep === 0 && (
                <div className="fu">
                  <div className="card" style={{ marginBottom: 16 }}>
                    <h3 className="step-title">Step 1 - Select Dispute</h3>
                    <p className="step-desc">
                      Choose an active dispute that needs follow-up.
                    </p>
                  </div>
                  {pendingDisputes.length === 0 ? (
                    <div
                      className="card"
                      style={{
                        textAlign: "center",
                        padding: 40,
                        color: "var(--t3)",
                      }}
                    >
                      <div
                        style={{ fontSize: 40, marginBottom: 12, opacity: 0.4 }}
                      >
                        📭
                      </div>
                      <p style={{ fontSize: 14 }}>
                        No active disputes to follow up on.
                      </p>
                      <p style={{ fontSize: 12, marginTop: 6 }}>
                        File disputes from the Analyze tab first.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="fu-dispute-grid">
                        {pendingDisputes.map((d) => (
                          <button
                            type="button"
                            key={d.id}
                            className={`card fu-disp-card${fuSelDispute?.id === d.id ? " selected" : ""}`}
                            onClick={() => setFuSelDispute(d)}
                          >
                            <div className="fu-disp-top">
                              <span className={`badge b-${d.status}`}>
                                {d.status.charAt(0).toUpperCase() +
                                  d.status.slice(1)}
                              </span>
                              <span
                                className="fu-disp-days"
                                style={{
                                  color:
                                    d.daysLeft < 10
                                      ? "var(--red)"
                                      : "var(--t3)",
                                }}
                              >
                                {d.daysLeft}d left
                              </span>
                            </div>
                            <div className="fu-disp-acct">{d.account}</div>
                            <div className="fu-disp-meta">
                              {d.clientName || "Manual"} • {d.bureau} •{" "}
                              {d.reason}
                            </div>
                            <div className="fu-disp-date">Filed: {d.date}</div>
                          </button>
                        ))}
                      </div>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-g"
                          disabled={!fuSelDispute}
                          onClick={() => setFuStep(1)}
                        >
                          Continue →
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {fuStep === 1 && fuSelDispute && (
                <div className="fu">
                  <div className="card" style={{ marginBottom: 16 }}>
                    <div className="fu-sel-summary">
                      <div>
                        <strong>Dispute:</strong> {fuSelDispute.account}
                      </div>
                      <div>
                        <strong>Filed:</strong> {fuSelDispute.date} •{" "}
                        <strong>Target:</strong> {fuSelDispute.bureau} •{" "}
                        <strong>Status:</strong> {fuSelDispute.status}
                      </div>
                    </div>
                  </div>
                  <div className="card">
                    <h3 className="step-title">Step 2 - Follow-Up Type</h3>
                    <p className="step-desc">
                      What happened after your initial dispute?
                    </p>
                    <div className="fu-type-grid">
                      {FOLLOWUP_TYPES.map((ft) => (
                        <button
                          type="button"
                          key={ft.id}
                          className={`fu-type-card${fuType === ft.id ? " on" : ""}`}
                          onClick={() => setFuType(ft.id)}
                        >
                          <div className="fu-type-top">
                            <span style={{ fontSize: 22 }}>{ft.icon}</span>
                            <span className="flag-fcra">{ft.fcra}</span>
                          </div>
                          <div className="fu-type-label">{ft.label}</div>
                          <div className="fu-type-desc">{ft.desc}</div>
                        </button>
                      ))}
                    </div>
                    <div className="fg full" style={{ marginTop: 16 }}>
                      <label className="fl" htmlFor="fu-context">
                        Additional Context (optional)
                      </label>
                      <textarea
                        id="fu-context"
                        className="ft"
                        placeholder={
                          "What specifically happened?\n- Agency sent a generic response with no details\n- 30 days passed with no response\n- Item was removed then reappeared\n- Experienced negative impact due to this item"
                        }
                        value={fuContext}
                        onChange={(e) => setFuContext(e.target.value)}
                        style={{ minHeight: 100 }}
                      />
                    </div>
                    <div className="btn-row">
                      <button
                        type="button"
                        className="btn btn-s"
                        onClick={() => setFuStep(0)}
                      >
                        ← Back
                      </button>
                      <button
                        type="button"
                        className="btn btn-g"
                        disabled={!fuType || fuGenerating}
                        onClick={handleFollowUpGenerate}
                      >
                        {fuGenerating
                          ? "Generating..."
                          : "Generate Follow-Up Letter"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {fuStep === 2 && fuGenerating && (
                <div
                  className="card fu"
                  style={{ textAlign: "center", padding: "60px 20px" }}
                >
                  <div className="spinner" />
                  <div className="gen-text">Generating follow-up letter...</div>
                  <div className="gen-sub">
                    Citing{" "}
                    {FOLLOWUP_TYPES.find((f) => f.id === fuType)?.fcra ||
                      "applicable sections"}
                  </div>
                </div>
              )}

              {fuStep === 3 && fuLetter && (
                <div className="fu">
                  <div className="card" style={{ marginBottom: 16 }}>
                    <div className="flags-hdr">
                      <div>
                        <h3 className="step-title" style={{ margin: 0 }}>
                          Follow-Up Letter Ready
                        </h3>
                        <p className="step-desc" style={{ margin: "4px 0 0" }}>
                          {fuSelDispute.account} •{" "}
                          {FOLLOWUP_TYPES.find((f) => f.id === fuType)?.label}
                        </p>
                      </div>
                      <div className="flags-act">
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={copyFuLetter}
                        >
                          {fuCopied ? "✓ Copied!" : "Copy"}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div
                    className="card"
                    style={{ padding: 0, overflow: "hidden" }}
                  >
                    <div
                      className="letter"
                      style={{ marginTop: 0, borderRadius: "var(--r2)" }}
                    >
                      {fuLetter}
                    </div>
                  </div>
                  <div className="btn-row" style={{ marginTop: 16 }}>
                    <button
                      type="button"
                      className="btn btn-s"
                      onClick={resetFollowUp}
                    >
                      ← New Follow-Up
                    </button>
                    <button
                      type="button"
                      className="btn btn-s"
                      onClick={() => {
                        setFuStep(1);
                        setFuLetter(null);
                      }}
                    >
                      Try Different Type
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "fcra" && (
            <div className="fu">
              <div className="sh">
                <div>
                  <h2>Statutory Reference</h2>
                  <p>Federal consumer credit reporting provisions</p>
                </div>
              </div>
              <div className="law-grid">
                {FCRA_REF.map((l) => (
                  <div key={l.s} className="card law">
                    <div className="ls">{l.s}</div>
                    <div className="lu">{l.u}</div>
                    <div className="lt">{l.t}</div>
                    <div className="lsm">{l.sum}</div>
                    <div className="luse">{l.use}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "croa" && (
            <div className="fu">
              <div className="sh">
                <div>
                  <h2>Consumer Rights</h2>
                  <p>Consumer organization provisions</p>
                </div>
              </div>
              <div className="law-grid">
                {CROA_REF.map((l) => (
                  <div key={l.s} className="card law">
                    <div className="ls">{l.s}</div>
                    <div className="lu">15 U.S.C. {l.s}</div>
                    <div className="lt">{l.t}</div>
                    <div className="lsm">{l.sum}</div>
                    <div className="luse">{l.use}</div>
                  </div>
                ))}
              </div>
              <div className="card callout" style={{ marginTop: 20 }}>
                <span style={{ fontSize: 28 }}>⚖️</span>
                <div>
                  <h4>Your Right to Self-Advocate</h4>
                  <p>
                    Under Sec. 1679c, you can dispute directly, for free. No
                    upfront fees (Sec. 1679b). 3-day cancellation right (Sec.
                    1679e).
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === "checklist" && (
            <div className="fu">
              <div className="sh">
                <div>
                  <h2>Checklist</h2>
                  <p>Step-by-step process</p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="lbl">Progress</div>
                  <div
                    style={{
                      fontSize: 22,
                      fontFamily: "'Playfair Display',serif",
                      color: "var(--gold)",
                    }}
                  >
                    {done}/{CHECKLIST.length}
                  </div>
                </div>
              </div>
              <div className="card">
                <div className="prog-bar" style={{ marginBottom: 20 }}>
                  <div
                    className="prog-fill"
                    style={{ width: `${(done / CHECKLIST.length) * 100}%` }}
                  />
                </div>
                {CHECKLIST.map((it, i) => (
                  <button
                    type="button"
                    key={it}
                    className="clitem"
                    onClick={() => toggle(i)}
                  >
                    <div className={`clbox${checks[i] ? " ck" : ""}`}>
                      {checks[i] ? "✓" : ""}
                    </div>
                    <div className={`cltext${checks[i] ? " done" : ""}`}>
                      <strong
                        style={{ color: checks[i] ? "var(--t3)" : "var(--t1)" }}
                      >
                        Step {i + 1}.
                      </strong>{" "}
                      {it}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  );
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700;800&family=Manrope:wght@300;400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
:root{--bg-0:#06090f;--bg-1:#0c1220;--bg-2:#131d30;--bg-3:#1a2540;--t1:#f0f2f8;--t2:#a0aec0;--t3:#5a6a85;--gold:#c9a227;--gold-l:#e8c84a;--gold-d:rgba(201,162,39,.12);--emerald:#2dd4a8;--red:#ef6461;--blue:#5b9cf6;--border:rgba(160,174,192,.07);--border-a:rgba(201,162,39,.25);--r:10px;--r2:16px}
*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Manrope',sans-serif;background:var(--bg-0);color:var(--t1);min-height:100vh;-webkit-font-smoothing:antialiased}
.shell{min-height:100vh;background:linear-gradient(175deg,var(--bg-0),var(--bg-1) 50%,#080c16);position:relative}
.shell::before{content:'';position:fixed;inset:0;background:radial-gradient(ellipse 70% 40% at 20% -10%,rgba(201,162,39,.04),transparent),radial-gradient(ellipse 50% 30% at 85% 110%,rgba(45,212,168,.025),transparent);pointer-events:none}
.hdr{position:sticky;top:0;z-index:200;backdrop-filter:blur(24px) saturate(180%);background:rgba(6,9,15,.75);border-bottom:1px solid var(--border)}
.hdr-in{max-width:1440px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;height:64px;padding:0 24px}
.logo-g{display:flex;align-items:center;gap:10px}.logo-m{width:36px;height:36px;background:linear-gradient(135deg,var(--gold),var(--gold-l));border-radius:8px;display:flex;align-items:center;justify-content:center;font-family:'Playfair Display',serif;font-weight:800;font-size:17px;color:var(--bg-0);box-shadow:0 3px 14px rgba(201,162,39,.3)}
.logo-t{font-family:'Playfair Display',serif;font-size:20px;font-weight:700;letter-spacing:-.5px}.logo-t em{color:var(--gold);font-style:normal}
.tabs{display:flex;gap:2px;background:rgba(26,37,64,.5);padding:3px;border-radius:var(--r)}.tab{padding:8px 14px;border-radius:7px;border:none;background:transparent;color:var(--t3);font-family:'Manrope',sans-serif;font-size:12px;font-weight:600;cursor:pointer;transition:all .18s;white-space:nowrap}.tab:hover{color:var(--t2)}.tab.on{background:var(--bg-3);color:var(--gold);box-shadow:0 2px 6px rgba(0,0,0,.25)}
.main{max-width:1440px;margin:0 auto;padding:24px;position:relative;z-index:1}
.card{background:var(--bg-2);border:1px solid var(--border);border-radius:var(--r2);padding:24px;transition:all .25s}.card:hover{border-color:var(--border-a)}
.api-bar{display:flex;gap:10px;align-items:center;margin-bottom:20px;padding:14px 18px;background:var(--bg-2);border:1px solid var(--border);border-radius:var(--r2);flex-wrap:wrap}
.api-bar .dot{width:10px;height:10px;border-radius:50%;flex-shrink:0}.api-bar .dot.on{background:var(--emerald);box-shadow:0 0 8px rgba(45,212,168,.5)}.api-bar .dot.off{background:var(--red);box-shadow:0 0 8px rgba(239,100,97,.4)}
.api-bar input{flex:1;min-width:180px;background:var(--bg-1);border:1px solid var(--border);border-radius:7px;padding:9px 12px;color:var(--t1);font-family:'IBM Plex Mono',monospace;font-size:12px;outline:none}.api-bar input:focus{border-color:var(--gold)}.api-bar input::placeholder{color:var(--t3)}
.api-label{font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:1px;white-space:nowrap}.api-status{font-size:11px;color:var(--t3);white-space:nowrap}
.model-select{background:var(--bg-1);border:1px solid var(--border);border-radius:7px;padding:9px 12px;color:var(--t1);font-family:'IBM Plex Mono',monospace;font-size:11px;outline:none;cursor:pointer;transition:border .2s}.model-select:focus{border-color:var(--gold)}.model-select option{background:var(--bg-1);color:var(--t1)}
.e2ee-note{font-size:10px;color:var(--t3);white-space:nowrap}.e2ee-note a{color:var(--gold);text-decoration:none}.e2ee-note a:hover{text-decoration:underline}
.sh{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;flex-wrap:wrap;gap:12px}.sh h2{font-family:'Playfair Display',serif;font-size:24px;font-weight:700}.sh p{font-size:13px;color:var(--t3);margin-top:2px}
.step-title{font-family:'Playfair Display',serif;font-size:19px;margin-bottom:4px}.step-desc{font-size:13px;color:var(--t3);margin-bottom:18px}
.fg{display:flex;flex-direction:column;gap:4px}.fg.full{grid-column:1/-1}.fl{font-size:11px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.8px;display:block;margin-bottom:2px}
.fi,.ft{background:var(--bg-1);border:1px solid var(--border);border-radius:7px;padding:10px 12px;color:var(--t1);font-family:'Manrope',sans-serif;font-size:13px;outline:none;transition:border .2s;width:100%}.fi:focus,.ft:focus{border-color:var(--gold);box-shadow:0 0 0 3px var(--gold-d)}.fi::placeholder,.ft::placeholder{color:var(--t3)}.ft{resize:vertical;min-height:80px;font-size:12px}
.fgrid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:18px}
.btn{padding:11px 22px;border-radius:7px;border:none;font-family:'Manrope',sans-serif;font-size:13px;font-weight:700;cursor:pointer;transition:all .18s;display:inline-flex;align-items:center;gap:6px}
.btn-g{background:linear-gradient(135deg,var(--gold),var(--gold-l));color:var(--bg-0);box-shadow:0 3px 14px rgba(201,162,39,.25)}.btn-g:hover{box-shadow:0 5px 22px rgba(201,162,39,.35);transform:translateY(-1px)}.btn-g:disabled{opacity:.5;cursor:not-allowed;transform:none;box-shadow:none}
.btn-s{background:var(--bg-3);color:var(--t1);border:1px solid var(--border)}.btn-s:hover{border-color:var(--t3)}
.btn-sm{padding:7px 14px;font-size:11px;border-radius:6px;background:var(--bg-3);color:var(--t1);border:1px solid var(--border);font-family:'Manrope',sans-serif;font-weight:600;cursor:pointer;transition:all .15s}.btn-sm:hover{border-color:var(--t3)}
.btn-g-sm{background:linear-gradient(135deg,var(--gold),var(--gold-l));color:var(--bg-0);border:none}
.btn-icon{background:none;border:1px solid var(--border);border-radius:6px;padding:6px 10px;cursor:pointer;font-size:14px;transition:all .15s}.btn-icon:hover{border-color:var(--gold);background:var(--gold-d)}
.btn-row{display:flex;gap:8px;margin-top:18px;flex-wrap:wrap}
.search-bar{margin-bottom:16px}.search-bar input{font-size:14px;padding:12px 16px}
.client-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}
.client-card{cursor:pointer;position:relative;padding:20px}.client-card:hover{transform:translateY(-2px);box-shadow:0 8px 30px rgba(0,0,0,.3)}
.cc-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
.cc-avatar{width:44px;height:44px;border-radius:10px;background:linear-gradient(135deg,var(--gold),var(--gold-l));display:flex;align-items:center;justify-content:center;font-family:'Playfair Display',serif;font-weight:800;font-size:20px;color:var(--bg-0)}.cc-avatar.lg{width:56px;height:56px;font-size:26px}
.cc-status-dot{width:8px;height:8px;border-radius:50%;background:var(--emerald)}
.cc-name{font-weight:700;font-size:16px;margin-bottom:2px}.cc-email{font-size:12px;color:var(--t3);margin-bottom:12px}
.cc-stats-row{display:flex;gap:16px;margin-bottom:12px;padding:10px 0;border-top:1px solid var(--border);border-bottom:1px solid var(--border)}
.cc-stat{display:flex;flex-direction:column;align-items:center;gap:2px}.cc-stat-n{font-family:'Playfair Display',serif;font-size:20px;font-weight:700}.cc-stat-n.cc-em{color:var(--emerald)}.cc-stat-l{font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px}
.cc-actions{display:flex;gap:6px;justify-content:flex-end}.client-form-card{margin-bottom:20px}
.detail-header{display:flex;align-items:center;gap:16px;flex-wrap:wrap}.detail-header h2{flex:1}
.detail-meta{display:flex;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--t3);margin-top:4px}
.detail-notes{margin-top:16px;padding:12px;background:var(--bg-1);border-radius:8px;font-size:13px;color:var(--t2);line-height:1.5}
.wiz-steps{display:flex;gap:4px;margin-bottom:24px;overflow-x:auto}
.wiz-s{display:flex;align-items:center;gap:5px;padding:7px 12px;border-radius:7px;background:var(--bg-2);border:1px solid var(--border);font-size:11px;color:var(--t3);white-space:nowrap;transition:all .2s}
.wiz-s.on{border-color:var(--gold);color:var(--gold);background:var(--gold-d)}.wiz-s.done{border-color:var(--emerald);color:var(--emerald);background:rgba(45,212,168,.08)}
.wiz-n{width:18px;height:18px;border-radius:50%;background:var(--bg-3);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:10px}
.wiz-s.on .wiz-n{background:var(--gold);color:var(--bg-0)}.wiz-s.done .wiz-n{background:var(--emerald);color:var(--bg-0)}.wiz-l{font-weight:600}
.input-modes{display:flex;gap:16px;align-items:stretch;margin-bottom:12px}
.upload-zone{min-width:180px;padding:24px 16px;border:2px dashed rgba(201,162,39,.2);border-radius:var(--r2);display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;transition:all .2s;text-align:center}.upload-zone:hover{border-color:var(--gold);background:var(--gold-d)}
.or-div{display:flex;align-items:center;padding:0 6px;color:var(--t3);font-size:11px;font-weight:700;text-transform:uppercase}
.report-ta{min-height:180px!important;font-family:'IBM Plex Mono',monospace;font-size:11px;line-height:1.6}
.text-stats{display:flex;gap:8px;font-size:11px;color:var(--t3);margin-bottom:6px}
.flags-hdr{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px}.flags-act{display:flex;gap:6px}
.flags-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px;margin-bottom:14px}
.flag-card{background:var(--bg-2);border:2px solid var(--border);border-radius:var(--r2);padding:16px;cursor:pointer;transition:all .2s}.flag-card:hover{border-color:var(--t3)}.flag-card.selected{border-color:var(--gold);background:var(--gold-d)}
.flag-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.flag-chk{width:20px;height:20px;border:2px solid var(--t3);border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;color:var(--bg-0);transition:all .15s}.flag-chk.on{background:var(--gold);border-color:var(--gold)}
.flag-sev{padding:2px 7px;border-radius:4px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;border:1px solid}
.flag-acct{font-weight:700;font-size:14px;margin-bottom:2px}.flag-num{font-family:'IBM Plex Mono',monospace;font-size:10px;color:var(--t3);margin-bottom:4px}
.flag-iss{font-size:12px;font-weight:600;color:var(--gold);margin-bottom:4px}.flag-exp{font-size:11px;color:var(--t2);line-height:1.45;margin-bottom:6px}
.flag-fcra{font-family:'IBM Plex Mono',monospace;font-size:9px;color:var(--emerald);background:rgba(45,212,168,.08);padding:3px 7px;border-radius:4px;display:inline-block}
.target-row{display:flex;gap:10px;margin-bottom:18px}.tcard{flex:1;padding:14px;border-radius:var(--r);border:2px solid var(--border);background:var(--bg-1);cursor:pointer;transition:all .18s}.tcard:hover{border-color:var(--t3)}.tcard.on{border-color:var(--gold);background:var(--gold-d)}
.ti{font-size:22px;margin-bottom:4px}.tl{font-weight:700;font-size:13px;margin-bottom:2px}.td{font-size:10px;color:var(--t3)}
.bureau-row{display:flex;gap:8px;margin-bottom:18px}.bchip{flex:1;padding:12px;border-radius:var(--r);border:2px solid var(--border);background:var(--bg-1);cursor:pointer;transition:all .18s;text-align:center}.bchip:hover{border-color:var(--t3)}.bchip.on{border-color:var(--gold);background:var(--gold-d)}
.bn{font-weight:700;font-size:13px}.ba{font-size:9px;color:var(--t3);margin-top:2px;white-space:pre-line;line-height:1.3}
.summary-box{background:var(--bg-1);border:1px solid var(--border);border-radius:var(--r);padding:14px 18px;margin-top:14px}
.sum-t{font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:1px;margin-bottom:8px}
.sum-r{display:flex;justify-content:space-between;padding:3px 0;font-size:12px;color:var(--t2)}.sum-r strong{color:var(--t1)}
.letters-list{display:flex;flex-direction:column;gap:10px}.ltr-card{overflow:hidden}
.lc-hdr{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}
.lc-n{font-family:'IBM Plex Mono',monospace;font-size:10px;color:var(--gold);font-weight:600;margin-bottom:1px}.lc-a{font-weight:700;font-size:15px}.lc-i{font-size:11px;color:var(--t3);margin-top:1px}
.letter{background:#fdfcf6;border:1px solid #e0dbd0;border-radius:var(--r);padding:32px;color:#1a1a1a;font-family:'IBM Plex Mono',monospace;font-size:11.5px;line-height:1.8;white-space:pre-wrap;max-height:480px;overflow-y:auto;margin-top:14px}
.prog-bar{height:4px;background:var(--bg-1);border-radius:2px;overflow:hidden;margin-top:14px}.prog-fill{height:100%;background:linear-gradient(135deg,var(--gold),var(--gold-l));border-radius:2px;transition:width .4s}
.loading-box{text-align:center;padding:36px 20px;margin-top:14px}
.spinner{width:44px;height:44px;border:3px solid var(--border);border-top-color:var(--gold);border-radius:50%;animation:spin .8s linear infinite;margin:0 auto 16px}
@keyframes spin{to{transform:rotate(360deg)}}
.gen-text{font-size:15px;color:var(--t2);margin-bottom:4px}.gen-sub{font-size:12px;color:var(--t3)}
.law-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}
.law{padding:20px}.law .ls{font-family:'IBM Plex Mono',monospace;font-size:11px;color:var(--gold);font-weight:600;margin-bottom:1px}.law .lu{font-family:'IBM Plex Mono',monospace;font-size:9px;color:var(--t3);margin-bottom:5px}
.law .lt{font-family:'Playfair Display',serif;font-size:16px;margin-bottom:6px}.law .lsm{font-size:12px;color:var(--t2);line-height:1.5;margin-bottom:8px}
.law .luse{font-size:10px;color:var(--emerald);font-weight:600;padding:4px 8px;background:rgba(45,212,168,.08);border-radius:4px;display:inline-block}
.callout{display:flex;gap:14px;align-items:flex-start;background:rgba(201,162,39,.04);border:1px solid rgba(201,162,39,.12)}
.callout h4{font-family:'Playfair Display',serif;font-size:16px;color:var(--gold);margin-bottom:4px}.callout p{font-size:12px;color:var(--t2);line-height:1.6}
.ttable{width:100%;border-collapse:separate;border-spacing:0 5px}.ttable th{text-align:left;padding:8px 12px;font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:1px;font-weight:700}
.ttable td{padding:12px;background:var(--bg-2);color:var(--t1);font-size:12px}.ttable tr td:first-child{border-radius:7px 0 0 7px}.ttable tr td:last-child{border-radius:0 7px 7px 0}
.badge{padding:3px 9px;border-radius:14px;font-size:10px;font-weight:700;display:inline-block}
.b-pending{background:rgba(251,191,36,.12);color:#fbbf24}.b-investigating{background:rgba(91,156,246,.12);color:var(--blue)}.b-resolved{background:rgba(45,212,168,.12);color:var(--emerald)}.b-rejected{background:rgba(239,100,97,.12);color:var(--red)}
.mono-sm{font-family:'IBM Plex Mono',monospace;font-size:11px}.c-em{color:var(--emerald)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:28px}
.stat{padding:20px}.stat .lbl{font-size:10px;color:var(--t3);font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px}.stat .val{font-family:'Playfair Display',serif;font-size:30px;line-height:1}.stat .sub{font-size:11px;color:var(--emerald);margin-top:4px;font-weight:600}
.clitem{display:flex;align-items:flex-start;gap:10px;padding:10px 0;border-bottom:1px solid var(--border);cursor:pointer}.clitem:last-child{border-bottom:none}
.clbox{width:18px;height:18px;border:2px solid var(--t3);border-radius:4px;flex-shrink:0;display:flex;align-items:center;justify-content:center;transition:all .15s;margin-top:2px;font-size:12px;font-weight:800;color:var(--bg-0)}.clbox.ck{background:var(--gold);border-color:var(--gold)}
.cltext{font-size:13px;color:var(--t2);line-height:1.5}.cltext.done{text-decoration:line-through;color:var(--t3)}
.err-box{background:rgba(239,100,97,.08);border:1px solid rgba(239,100,97,.2);border-radius:var(--r);padding:12px 16px;margin-bottom:14px;color:var(--red);font-size:12px;line-height:1.5}
.empty{text-align:center;padding:40px 16px;color:var(--t3)}
@keyframes fu{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}.fu{animation:fu .4s ease-out forwards}
.fu-btn{white-space:nowrap}
.fu-dispute-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px;margin-bottom:14px}
.fu-disp-card{cursor:pointer;padding:18px;transition:all .2s}.fu-disp-card:hover{border-color:var(--t3)}.fu-disp-card.selected{border-color:var(--gold);background:var(--gold-d)}
.fu-disp-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.fu-disp-days{font-family:'IBM Plex Mono',monospace;font-size:11px;font-weight:600}
.fu-disp-acct{font-weight:700;font-size:15px;margin-bottom:4px}.fu-disp-meta{font-size:11px;color:var(--t3);margin-bottom:4px}
.fu-disp-date{font-family:'IBM Plex Mono',monospace;font-size:10px;color:var(--t3)}
.fu-sel-summary{font-size:13px;color:var(--t2);line-height:1.7}.fu-sel-summary strong{color:var(--t1)}
.fu-type-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px;margin-bottom:8px}
.fu-type-card{background:var(--bg-1);border:2px solid var(--border);border-radius:var(--r);padding:16px;cursor:pointer;transition:all .18s}.fu-type-card:hover{border-color:var(--t3);background:var(--bg-3)}.fu-type-card.on{border-color:var(--gold);background:var(--gold-d)}
.fu-type-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.fu-type-label{font-weight:700;font-size:13px;margin-bottom:4px}.fu-type-desc{font-size:11px;color:var(--t3);line-height:1.4}
@media(max-width:768px){.hdr-in{padding:0 12px}.main{padding:12px}.fgrid{grid-template-columns:1fr}.flags-grid,.client-grid,.fu-dispute-grid,.fu-type-grid{grid-template-columns:1fr}.bureau-row,.target-row{flex-direction:column}.law-grid{grid-template-columns:1fr}.tabs{overflow-x:auto;-webkit-overflow-scrolling:touch}.input-modes{flex-direction:column}.or-div{padding:6px 0}.wiz-l{display:none}.detail-header{flex-direction:column;align-items:flex-start}}
`;
