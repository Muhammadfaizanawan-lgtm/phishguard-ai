import { useState, useRef, useEffect } from 'react';
import { Shield, LogOut, Upload, FileText, Search, History, Settings, Mail, CheckCircle, XCircle, Key, Eye, EyeOff, Server, Clock, Link as LinkIcon, Image as ImageIcon, FileSpreadsheet, BarChart3 } from 'lucide-react';
import ChartsView from './ChartsView';
import { ScoreInfoNote, ScoreInfoNoteCompact } from '../components/ScoreInfoNote';

interface DashboardProps {
  userName: string;
  onLogout: () => void;
}

function highlightText(text: string) {
  const keywords = ['urgent', 'immediately', 'password', 'account', 'verify', 'login', 'bank', 'suspended'];
  const parts = text.split(new RegExp(`(${keywords.join('|')})`, 'gi'));
  return parts.map((part, i) => 
    keywords.some(k => part.toLowerCase().includes(k)) 
      ? <span key={i} className="bg-yellow-500/30 text-yellow-300 px-1 rounded">{part}</span> 
      : part
  );
}

function formatLocalTime(utcString: string) {
  if (!utcString) return 'N/A';
  try {
    const date = new Date(utcString.endsWith('Z') ? utcString : utcString + 'Z');
    return date.toLocaleString('en-PK', { timeZone: 'Asia/Karachi' });
  } catch {
    return utcString;
  }
}

export default function Dashboard({ userName, onLogout }: DashboardProps) {
  const [activeTab, setActiveTab] = useState('intake');
  const [emailText, setEmailText] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [officeFile, setOfficeFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [activeInputType, setActiveInputType] = useState<'email' | 'pdf' | 'url' | 'image' | 'office'>('email');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const officeInputRef = useRef<HTMLInputElement>(null);

  const [mailboxEmail, setMailboxEmail] = useState('');
  const [appPassword, setAppPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  const [logs, setLogs] = useState<any[]>([]);
  const [totalLogs, setTotalLogs] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [riskFilter, setRiskFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLog, setSelectedLog] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);

  useEffect(() => {
    if (activeTab === 'history') fetchLogs();
  }, [activeTab, currentPage, riskFilter, searchTerm]);

  const fetchLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const params = new URLSearchParams({
        skip: (currentPage * 20).toString(),
        limit: "20",
        risk_level: riskFilter,
        search: searchTerm
      });
      const res = await fetch(`http://127.0.0.1:8000/api/logs?${params}`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('phishguard_token')}` }
      });
      if (!res.ok) throw new Error("Failed to fetch logs");
      const data = await res.json();
      setLogs(data.logs);
      setTotalLogs(data.total);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const handleDeleteLog = async (logId: number) => {
    if (!confirm("Delete this entry?")) return;
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/logs/${logId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('phishguard_token')}` }
      });
      if (res.ok) fetchLogs();
    } catch (e) {
      alert("Failed to delete");
    }
  };

  const openDetailsModal = async (logId: number) => {
    setIsModalOpen(true);
    setModalLoading(true);
    setSelectedLog(null);
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/logs/${logId}/details`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('phishguard_token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSelectedLog(data);
      }
    } catch (e) {
      alert("Failed to load details");
    } finally {
      setModalLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/upload-email', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('phishguard_token')}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setEmailText(data.content);
    } catch (err: any) {
      alert("Error reading file: " + err.message);
    }
  };

  const handleAnalyze = async () => {
    if (!emailText.trim()) return alert("Please paste some email content first.");
    setIsAnalyzing(true); setResult(null);
    try {
      const response = await fetch('http://127.0.0.1:8000/api/analyze-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('phishguard_token')}`
        },
        body: JSON.stringify({ content: emailText })
      });
      if (!response.ok) throw new Error('Analysis failed');
      const data = await response.json();
      setResult(data);
    } catch (error) {
      alert("Analysis failed.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handlePdfUpload = async () => {
    if (!pdfFile) return alert("Please select a PDF first.");
    setIsAnalyzing(true); setResult(null);
    const formData = new FormData();
    formData.append("file", pdfFile);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/analyze-pdf', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('phishguard_token')}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setResult(data);
    } catch (err: any) {
      alert("PDF Analysis Error: " + err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUrlAnalyze = async () => {
    if (!urlInput.trim()) return alert("Please enter a URL.");
    setIsAnalyzing(true); setResult(null);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/analyze-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('phishguard_token')}`
        },
        body: JSON.stringify({ url: urlInput })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setResult(data);
    } catch (err: any) {
      alert("URL Analysis Error: " + err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleImageUpload = async () => {
    if (!imageFile) return alert("Please select an image first.");
    setIsAnalyzing(true); setResult(null);
    const formData = new FormData();
    formData.append("file", imageFile);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/analyze-image', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('phishguard_token')}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setResult(data);
    } catch (err: any) {
      alert("Image Analysis Error: " + err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleOfficeUpload = async () => {
    if (!officeFile) return alert("Please select an Office file first.");
    setIsAnalyzing(true); setResult(null);
    const formData = new FormData();
    formData.append("file", officeFile);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/analyze-office', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('phishguard_token')}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setResult(data);
    } catch (err: any) {
      alert("Office Analysis Error: " + err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleConnectMailbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mailboxEmail || !appPassword) return alert("Please enter email and app password");
    setIsConnecting(true);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/mailbox/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: mailboxEmail, app_password: appPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        alert("Connection Error: " + (data.detail || "Check your credentials"));
        setIsConnecting(false);
        return;
      }
      setIsConnected(true);
      alert("Mailbox connected successfully!");
    } catch (error: any) {
      alert("Network Error: " + error.message);
    } finally {
      setIsConnecting(false);
    }
  };

    const handleDeleteHistory = async () => {
    if (!confirm("Are you sure you want to delete ALL history?")) return;
    try {
      const res = await fetch('http://127.0.0.1:8000/api/logs/delete-all', {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('phishguard_token')}` }
      });
      if (res.ok) {
        alert("History deleted successfully!");
        setLogs([]);
        setTotalLogs(0);
      } else {
        alert("Backend error: Failed to delete history.");
      }
    } catch (e) {
      alert("Network error: Failed to delete history.");
    }
  };

  const handleChangePassword = async () => {
    const oldP = (document.getElementById('oldPass') as HTMLInputElement).value;
    const newP = (document.getElementById('newPass') as HTMLInputElement).value;
    if (!oldP || !newP) return alert("Please fill both fields");
    
    const res = await fetch('http://127.0.0.1:8000/api/user/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('phishguard_token')}` },
      body: JSON.stringify({ old_password: oldP, new_password: newP })
    });
    if (res.ok) alert("Password changed!");
    else alert("Error changing password");
  };

  const totalPages = Math.ceil(totalLogs / 20);

  return (
    <div className="min-h-screen flex bg-slate-950 font-sans text-slate-200">
      <div className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col">
        <div className="p-6 flex items-center gap-3 border-b border-slate-800">
          <Shield className="h-8 w-8 text-cyan-500" />
          <span className="text-xl font-bold text-white tracking-wide">PhishGuard AI</span>
        </div>

        <div className="flex-1 py-6 space-y-2 px-4">
          <button onClick={() => setActiveTab('intake')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'intake' ? 'bg-cyan-500/10 text-cyan-500' : 'hover:bg-slate-800 text-slate-400'}`}>
            <Search className="h-5 w-5" /> Threat Intake
          </button>
          <button onClick={() => setActiveTab('overview')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'overview' ? 'bg-cyan-500/10 text-cyan-500' : 'hover:bg-slate-800 text-slate-400'}`}>
            <BarChart3 className="h-5 w-5" /> Dashboard
          </button>
          <button onClick={() => setActiveTab('mailbox')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'mailbox' ? 'bg-cyan-500/10 text-cyan-500' : 'hover:bg-slate-800 text-slate-400'}`}>
            <Mail className="h-5 w-5" /> Mailbox Connection
          </button>
          <button onClick={() => setActiveTab('history')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'history' ? 'bg-cyan-500/10 text-cyan-500' : 'hover:bg-slate-800 text-slate-400'}`}>
            <History className="h-5 w-5" /> Analysis History
          </button>
          <button onClick={() => setActiveTab('settings')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'settings' ? 'bg-cyan-500/10 text-cyan-500' : 'hover:bg-slate-800 text-slate-400'}`}>
            <Settings className="h-5 w-5" /> Settings
          </button>
        </div>

        <div className="p-4 border-t border-slate-800">
          <div className="mb-4 px-4 text-sm text-slate-400">Signed in as <br/><span className="text-white font-medium">{userName}</span></div>
          <button onClick={onLogout} className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg transition-colors">
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </div>

      <div className="flex-1 p-10 overflow-y-auto">
        {activeTab === 'overview' && <ChartsView />}

        {activeTab === 'intake' && (
          <div className="max-w-4xl mx-auto space-y-8">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">Threat Intake</h1>
              <p className="text-slate-400">Analyze emails, PDFs, URLs, images, and Office files for phishing threats.</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
              <div className="flex items-center gap-4 mb-4 border-b border-slate-800 pb-4 overflow-x-auto">
                <button onClick={() => setActiveInputType('email')} className={`flex items-center gap-2 pb-2 font-medium whitespace-nowrap ${activeInputType === 'email' ? 'text-cyan-500 border-b-2 border-cyan-500' : 'text-slate-400 hover:text-white transition-colors'}`}>
                  <FileText className="h-4 w-4" /> Email Text
                </button>
                <button onClick={() => setActiveInputType('pdf')} className={`flex items-center gap-2 pb-2 font-medium whitespace-nowrap ${activeInputType === 'pdf' ? 'text-cyan-500 border-b-2 border-cyan-500' : 'text-slate-400 hover:text-white transition-colors'}`}>
                  <Upload className="h-4 w-4" /> PDF File
                </button>
                <button onClick={() => setActiveInputType('url')} className={`flex items-center gap-2 pb-2 font-medium whitespace-nowrap ${activeInputType === 'url' ? 'text-cyan-500 border-b-2 border-cyan-500' : 'text-slate-400 hover:text-white transition-colors'}`}>
                  <LinkIcon className="h-4 w-4" /> Link / URL
                </button>
                <button onClick={() => setActiveInputType('image')} className={`flex items-center gap-2 pb-2 font-medium whitespace-nowrap ${activeInputType === 'image' ? 'text-cyan-500 border-b-2 border-cyan-500' : 'text-slate-400 hover:text-white transition-colors'}`}>
                  <ImageIcon className="h-4 w-4" /> Image
                </button>
                <button onClick={() => setActiveInputType('office')} className={`flex items-center gap-2 pb-2 font-medium whitespace-nowrap ${activeInputType === 'office' ? 'text-cyan-500 border-b-2 border-cyan-500' : 'text-slate-400 hover:text-white transition-colors'}`}>
                  <FileSpreadsheet className="h-4 w-4" /> Office File
                </button>
              </div>

              {activeInputType === 'email' && (
                <>
                  <div className="flex items-center gap-3 mb-3">
                    <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-500 rounded-lg text-xs font-medium transition-colors">
                      <Upload className="h-4 w-4" /> Upload .eml / .txt / .html
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".txt,.eml,.html" className="hidden" />
                  </div>
                  <textarea
                    value={emailText}
                    onChange={(e) => setEmailText(e.target.value)}
                    placeholder="Paste the full email content here..."
                    className="w-full h-40 bg-slate-950 border border-slate-700 rounded-lg p-4 text-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-mono text-sm resize-none mb-4"
                  />
                  <div className="flex justify-between items-center">
                    <p className="text-xs text-slate-500">Raw email content is processed securely.</p>
                    <button onClick={handleAnalyze} disabled={isAnalyzing || !emailText.trim()} className="px-8 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg transition-all disabled:opacity-50 flex items-center gap-2">
                      {isAnalyzing ? 'Analyzing...' : <><Shield className="h-4 w-4" /> Analyze Email</>}
                    </button>
                  </div>
                </>
              )}

              {activeInputType === 'pdf' && (
                <>
                  <div onClick={() => pdfInputRef.current?.click()} className="w-full h-40 bg-slate-950 border-2 border-dashed border-slate-700 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-cyan-500 transition-colors mb-4">
                    <Upload className="h-10 w-10 text-slate-500 mb-2" />
                    <p className="text-slate-400 text-sm">{pdfFile ? pdfFile.name : "Click to select a PDF file (Max 10 MB)"}</p>
                  </div>
                  <input type="file" ref={pdfInputRef} accept=".pdf" className="hidden" onChange={(e) => setPdfFile(e.target.files?.[0] || null)} />
                  <div className="flex justify-end">
                    <button onClick={handlePdfUpload} disabled={isAnalyzing || !pdfFile} className="px-8 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg transition-all disabled:opacity-50 flex items-center gap-2">
                      {isAnalyzing ? 'Analyzing...' : <><Shield className="h-4 w-4" /> Analyze PDF</>}
                    </button>
                  </div>
                </>
              )}

              {activeInputType === 'url' && (
                <>
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com/login"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-4 text-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-mono text-sm mb-4"
                  />
                  <p className="text-xs text-slate-500 mb-4">The URL will be analyzed as text only. We never visit or open it.</p>
                  <div className="flex justify-end">
                    <button onClick={handleUrlAnalyze} disabled={isAnalyzing || !urlInput.trim()} className="px-8 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg transition-all disabled:opacity-50 flex items-center gap-2">
                      {isAnalyzing ? 'Analyzing...' : <><Shield className="h-4 w-4" /> Analyze URL</>}
                    </button>
                  </div>
                </>
              )}

              {activeInputType === 'image' && (
                <>
                  <div onClick={() => imageInputRef.current?.click()} className="w-full h-40 bg-slate-950 border-2 border-dashed border-slate-700 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-cyan-500 transition-colors mb-4">
                    <Upload className="h-10 w-10 text-slate-500 mb-2" />
                    <p className="text-slate-400 text-sm">{imageFile ? imageFile.name : "Click to select an Image (PNG, JPG, JPEG)"}</p>
                  </div>
                  <input type="file" ref={imageInputRef} accept=".png,.jpg,.jpeg" className="hidden" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
                  <div className="flex justify-end">
                    <button onClick={handleImageUpload} disabled={isAnalyzing || !imageFile} className="px-8 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg transition-all disabled:opacity-50 flex items-center gap-2">
                      {isAnalyzing ? 'Analyzing...' : <><Shield className="h-4 w-4" /> Analyze Image</>}
                    </button>
                  </div>
                </>
              )}

              {activeInputType === 'office' && (
                <>
                  <div onClick={() => officeInputRef.current?.click()} className="w-full h-40 bg-slate-950 border-2 border-dashed border-slate-700 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-cyan-500 transition-colors mb-4">
                    <Upload className="h-10 w-10 text-slate-500 mb-2" />
                    <p className="text-slate-400 text-sm">{officeFile ? officeFile.name : "Click to select an Office File (.docx, .xlsx)"}</p>
                  </div>
                  <input type="file" ref={officeInputRef} accept=".docx,.xlsx" className="hidden" onChange={(e) => setOfficeFile(e.target.files?.[0] || null)} />
                  <div className="flex justify-end">
                    <button onClick={handleOfficeUpload} disabled={isAnalyzing || !officeFile} className="px-8 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg transition-all disabled:opacity-50 flex items-center gap-2">
                      {isAnalyzing ? 'Analyzing...' : <><Shield className="h-4 w-4" /> Analyze Office File</>}
                    </button>
                  </div>
                </>
              )}
            </div>

            {result && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl animate-in fade-in">
                <h2 className="text-xl font-bold text-white mb-4">Analysis Result</h2>

                <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 mb-6">
                  <p className="text-sm text-slate-300">{result.summary || 'Analysis complete.'}</p>
                </div>

                <div className="mb-6">
                  <div className="flex items-center gap-4">
                    <div className={`px-4 py-2 rounded-full font-bold text-sm ${result.risk_level === 'High' ? 'bg-red-500/20 text-red-500 border border-red-500/50' : result.risk_level === 'Medium' ? 'bg-yellow-500/20 text-yellow-500 border border-yellow-500/50' : result.risk_level === 'Inconclusive' ? 'bg-slate-500/20 text-slate-400 border border-slate-500/50' : 'bg-green-500/20 text-green-500 border border-green-500/50'}`}>
                      {result.risk_level || 'Low'} Risk
                    </div>
                    <div className="text-slate-400 text-sm">Score: <span className="text-white font-bold">{result.risk_score}/100</span></div>
                  </div>
                  <ScoreInfoNote />
                </div>

                {result.breakdown && result.breakdown.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-sm font-semibold text-slate-300 mb-2 uppercase tracking-wider">Why This Score?</h3>
                    <div className="bg-slate-950 rounded-lg border border-slate-800 overflow-hidden">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-900 text-xs uppercase text-slate-500">
                          <tr>
                            <th className="px-4 py-2 text-left">Indicator</th>
                            <th className="px-4 py-2 text-left">Reason</th>
                            <th className="px-4 py-2 text-right">Points</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {result.breakdown.map((b: any, i: number) => (
                            <tr key={i}>
                              <td className="px-4 py-2 text-slate-300">{b.indicator}</td>
                              <td className="px-4 py-2 text-slate-400">{b.reason}</td>
                              <td className="px-4 py-2 text-right font-mono text-slate-300">{b.points > 0 ? `+${b.points}` : b.points}</td>
                            </tr>
                          ))}
                          <tr className="bg-slate-900">
                            <td colSpan={2} className="px-4 py-2 text-slate-200 font-bold">Total</td>
                            <td className="px-4 py-2 text-right font-bold text-cyan-500">{result.risk_score}/100</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {result.input_type === 'email' && result.parsed_metadata?.clean_body && (
                  <div className="mb-6">
                    <h3 className="text-sm font-semibold text-slate-300 mb-2 uppercase tracking-wider">Highlighted Content</h3>
                    <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 font-mono text-xs text-slate-400 max-h-48 overflow-y-auto whitespace-pre-wrap">
                      {highlightText(result.parsed_metadata.clean_body)}
                    </div>
                  </div>
                )}

                {result.parsed_metadata?.links && result.parsed_metadata.links.length > 0 && (
                  <div className="mb-4">
                    <h3 className="text-sm font-semibold text-slate-300 mb-2 uppercase tracking-wider">Extracted Links (Not Clickable)</h3>
                    <ul className="text-xs text-red-400 space-y-1 max-h-24 overflow-y-auto font-mono break-all">
                      {result.parsed_metadata.links.map((l: string, i: number) => (
                        <li key={i} className="bg-red-500/5 p-2 rounded border border-red-500/20">{l}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.parsed_metadata?.has_javascript && (
                  <div className="bg-red-500/10 border border-red-500/50 p-3 rounded-lg mb-4">
                    <span className="text-red-500 text-sm font-bold">⚠️ Embedded JavaScript detected in PDF</span>
                  </div>
                )}

                {result.parsed_metadata?.has_macro && (
                  <div className="bg-red-500/10 border border-red-500/50 p-3 rounded-lg mb-4">
                    <span className="text-red-500 text-sm font-bold">⚠️ Macro detected in Office file (never executed)</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'mailbox' && (
          <div className="max-w-4xl mx-auto space-y-8">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">Mailbox Connection</h1>
              <p className="text-slate-400">Connect your Gmail account to automatically scan incoming emails.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-8 shadow-xl">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-cyan-500/10 rounded-lg">
                    <Server className="h-6 w-6 text-cyan-500" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">IMAP Server Settings</h2>
                    <p className="text-xs text-slate-400">Secure read-only access to your inbox</p>
                  </div>
                </div>

                <form onSubmit={handleConnectMailbox} className="space-y-5">
                  <div>
                    <label className="text-sm font-medium text-slate-300 block mb-1">Gmail Address</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Mail className="h-5 w-5 text-slate-500" />
                      </div>
                      <input type="email" value={mailboxEmail} onChange={(e) => setMailboxEmail(e.target.value)} placeholder="yourname@gmail.com" disabled={isConnected} className="block w-full pl-10 pr-3 py-3 border border-slate-700 rounded-lg bg-slate-950 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 disabled:opacity-50" />
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-300 block mb-1">App Password</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Key className="h-5 w-5 text-slate-500" />
                      </div>
                      <input type={showPassword ? "text" : "password"} value={appPassword} onChange={(e) => setAppPassword(e.target.value)} placeholder="16-character app password" disabled={isConnected} className="block w-full pl-10 pr-10 py-3 border border-slate-700 rounded-lg bg-slate-950 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 disabled:opacity-50" />
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center cursor-pointer" onClick={() => setShowPassword(!showPassword)}>
                        {showPassword ? <EyeOff className="h-5 w-5 text-slate-500" /> : <Eye className="h-5 w-5 text-slate-500" />}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    {!isConnected ? (
                      <button type="submit" disabled={isConnecting} className="w-full flex justify-center py-3 px-4 rounded-lg shadow-sm text-sm font-bold text-slate-950 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 transition-all">
                        {isConnecting ? 'Connecting to IMAP...' : 'Connect Mailbox'}
                      </button>
                    ) : (
                      <button type="button" onClick={() => setIsConnected(false)} className="w-full flex justify-center py-3 px-4 rounded-lg shadow-sm text-sm font-bold text-red-500 bg-red-500/10 border border-red-500/50 hover:bg-red-500/20 transition-all">
                        Disconnect Mailbox
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="space-y-6">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                  <h3 className="text-sm font-semibold text-slate-300 mb-4 uppercase tracking-wider">Connection Status</h3>
                  <div className={`flex items-center gap-2 mb-4 px-3 py-2 rounded-lg font-bold text-sm border ${isConnected ? 'bg-green-500/10 text-green-500 border-green-500/30' : 'bg-slate-800 text-slate-400 border-slate-700'}`}>
                    {isConnected ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    {isConnected ? 'Connected' : 'Not Connected'}
                  </div>
                  <p className="text-xs text-slate-400">
                    {isConnected ? "Auto-scan is active. Checking for new emails every 60 seconds." : "Connect your mailbox to enable automatic phishing detection."}
                  </p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                  <h3 className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">Privacy & Security</h3>
                  <ul className="space-y-3 text-xs text-slate-400">
                    <li className="flex items-start gap-2"><Shield className="h-4 w-4 text-cyan-500 shrink-0 mt-0.5" /> Read-only access (we never delete or modify emails).</li>
                    <li className="flex items-start gap-2"><Key className="h-4 w-4 text-cyan-500 shrink-0 mt-0.5" /> Credentials are encrypted and never stored in plain text.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex justify-between items-center flex-wrap gap-4">
              <div>
                <h1 className="text-3xl font-bold text-white mb-2">Analysis History</h1>
                <p className="text-slate-400 mb-2">Past analyses. Click any row to view details.</p>
                <ScoreInfoNoteCompact />
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  placeholder="Search sender or subject..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm w-64"
                />
                <select
                  value={riskFilter}
                  onChange={(e) => setRiskFilter(e.target.value)}
                  className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm"
                >
                  <option value="All">All Risks</option>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
                <button onClick={fetchLogs} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-500 rounded-lg text-sm">Refresh</button>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl overflow-x-auto">
              {isLoadingLogs ? (
                <div className="p-8 text-center text-slate-400">Loading history...</div>
              ) : logs.length === 0 ? (
                <div className="p-8 text-center text-slate-400">No analyses found.</div>
              ) : (
                <table className="w-full text-left text-sm text-slate-300 min-w-[900px]">
                  <thead className="bg-slate-950 text-xs uppercase text-slate-500 border-b border-slate-800">
                    <tr>
                      <th className="px-4 py-4">Date</th>
                      <th className="px-4 py-4">Source</th>
                      <th className="px-4 py-4">Type</th>
                      <th className="px-4 py-4">Sender</th>
                      <th className="px-4 py-4">Subject</th>
                      <th className="px-4 py-4">Risk</th>
                      <th className="px-4 py-4">Score</th>
                      <th className="px-4 py-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {logs.map((log: any) => (
                      <tr 
                        key={log.id} 
                        onClick={() => openDetailsModal(log.id)}
                        className="hover:bg-slate-800/50 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3 text-xs">{formatLocalTime(log.created_at)}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded text-xs font-mono uppercase ${log.source === 'Mailbox' ? 'bg-cyan-500/20 text-cyan-400' : 'bg-slate-700 text-slate-300'}`}>
                            {log.source || 'Manual'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 rounded text-xs font-mono uppercase bg-slate-700 text-slate-300">{log.input_type || 'email'}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs truncate max-w-[150px]">{log.sender}</td>
                        <td className="px-4 py-3 truncate max-w-[200px]">{log.subject}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-full text-xs font-bold ${log.risk_score >= 60 ? 'bg-red-500/20 text-red-500' : log.risk_score >= 30 ? 'bg-yellow-500/20 text-yellow-500' : 'bg-green-500/20 text-green-500'}`}>
                            {log.risk_score >= 60 ? 'High' : log.risk_score >= 30 ? 'Medium' : 'Low'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold">{log.risk_score}/100</td>
                        <td className="px-4 py-3">
                          <button onClick={(e) => { e.stopPropagation(); handleDeleteLog(log.id); }} className="px-2 py-1 bg-red-500/20 text-red-500 rounded text-xs hover:bg-red-500/30">
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-between items-center">
                <button onClick={() => setCurrentPage(p => Math.max(p - 1, 0))} disabled={currentPage === 0} className="px-4 py-2 bg-slate-800 text-cyan-500 rounded-lg disabled:opacity-50">Previous</button>
                <span className="text-slate-400 text-sm">Page {currentPage + 1} of {totalPages}</span>
                <button onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages - 1))} disabled={currentPage >= totalPages - 1} className="px-4 py-2 bg-slate-800 text-cyan-500 rounded-lg disabled:opacity-50">Next</button>
              </div>
            )}

            {/* Details Modal */}
            {isModalOpen && (
              <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setIsModalOpen(false)}>
                <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
                  {modalLoading ? (
                    <div className="text-center py-12 text-slate-400">Loading details...</div>
                  ) : selectedLog ? (
                    <>
                      <div className="flex justify-between items-start mb-4">
                        <h2 className="text-2xl font-bold text-white">Analysis Details</h2>
                        <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
                        <div className="bg-slate-950 p-2 rounded"><span className="text-slate-500">Source:</span> <span className="text-white">{selectedLog.source}</span></div>
                        <div className="bg-slate-950 p-2 rounded"><span className="text-slate-500">Type:</span> <span className="text-white">{selectedLog.input_type}</span></div>
                        <div className="bg-slate-950 p-2 rounded col-span-2"><span className="text-slate-500">Sender:</span> <span className="text-white font-mono">{selectedLog.sender}</span></div>
                        <div className="bg-slate-950 p-2 rounded col-span-2"><span className="text-slate-500">Subject:</span> <span className="text-white">{selectedLog.subject}</span></div>
                        <div className="bg-slate-950 p-2 rounded"><span className="text-slate-500">Date:</span> <span className="text-white">{selectedLog.date}</span></div>
                        <div className="bg-slate-950 p-2 rounded"><span className="text-slate-500">Message-ID:</span> <span className="text-white font-mono text-xs">{selectedLog.message_id}</span></div>
                        <div className="bg-slate-950 p-2 rounded"><span className="text-slate-500">Risk:</span> <span className={`font-bold ${selectedLog.risk_level === 'High' ? 'text-red-500' : selectedLog.risk_level === 'Medium' ? 'text-yellow-500' : 'text-green-500'}`}>{selectedLog.risk_level} ({selectedLog.risk_score}/100)</span></div>
                      </div>

                      <h3 className="text-sm font-semibold text-slate-300 mb-2 uppercase tracking-wider">Why This Score?</h3>
                      <div className="bg-slate-950 rounded-lg border border-slate-800 overflow-hidden mb-4">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-900 text-xs uppercase text-slate-500">
                            <tr>
                              <th className="px-4 py-2 text-left">Indicator</th>
                              <th className="px-4 py-2 text-left">Reason</th>
                              <th className="px-4 py-2 text-right">Points</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800">
                            {selectedLog.breakdown && selectedLog.breakdown.map((b: any, i: number) => (
                              <tr key={i}>
                                <td className="px-4 py-2 text-slate-300">{b.indicator}</td>
                                <td className="px-4 py-2 text-slate-400">{b.reason}</td>
                                <td className="px-4 py-2 text-right font-mono">{b.points > 0 ? `+${b.points}` : b.points}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {selectedLog.clean_body && (
                        <div>
                          <h3 className="text-sm font-semibold text-slate-300 mb-2 uppercase tracking-wider">Email Preview</h3>
                          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 font-mono text-xs text-slate-400 max-h-40 overflow-y-auto whitespace-pre-wrap">
                            {highlightText(selectedLog.clean_body)}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center py-12 text-slate-400">No details found.</div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <h1 className="text-3xl font-bold text-white mb-2">Settings</h1>
            
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h2 className="text-lg font-bold text-white mb-4">Profile</h2>
              <p className="text-slate-400">Name: <span className="text-white">{userName}</span></p>
            </div>
            
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-white">Change Password</h2>
              <input type="password" id="oldPass" placeholder="Old Password" className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-white" />
              <input type="password" id="newPass" placeholder="New Password" className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-white" />
              <button onClick={handleChangePassword} className="px-4 py-2 bg-cyan-500 text-slate-950 font-bold rounded-lg">Update Password</button>
            </div>
            
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h2 className="text-lg font-bold text-white mb-2">Danger Zone</h2>
              <button onClick={handleDeleteHistory} className="px-4 py-2 bg-red-500/20 text-red-500 border border-red-500/50 rounded-lg">Delete All History</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}