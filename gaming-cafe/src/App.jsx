import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import './App.css'

function App() {
  const [hardware, setHardware] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState('HOME') // 'HOME', 'PC', 'PS5', 'HISTORY'

  useEffect(() => {
    fetchHardware()
    
    // Live Hardware Updates
    const channel = supabase
      .channel('hardware_updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'hardware' }, (payload) => {
        setHardware(current => current.map(item => item.id === payload.new.id ? payload.new : item))
      })
      .subscribe()
      
    return () => { supabase.removeChannel(channel) }
  }, [])

  // Fetch Live Status
  async function fetchHardware() {
    const { data } = await supabase.from('hardware').select('*').order('id')
    setHardware(data || [])
    setLoading(false)
  }

  // Fetch History Logs
  async function fetchHistory() {
    const { data } = await supabase
      .from('history')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(20) // Only show last 20 events
    setHistory(data || [])
  }

  // Switch to History View
  function openHistory() {
    fetchHistory()
    setView('HISTORY')
  }

  // Booking Logic + Log to History
  async function bookSeat(id) {
    // 1. Optimistic UI Update
    setHardware(current => current.map(item => item.id === id ? { ...item, status: 'occupied' } : item))
    
    // 2. Update Hardware Table
    await supabase.from('hardware').update({ status: 'occupied' }).eq('id', id)
    
    // 3. Add to History Log
    await supabase.from('history').insert([{ device_id: id, action: 'SECURED' }])
  }

  // Reset Logic + Log to History
  async function releaseSeat(id) {
    setHardware(current => current.map(item => item.id === id ? { ...item, status: 'open' } : item))
    await supabase.from('hardware').update({ status: 'open' }).eq('id', id)
    await supabase.from('history').insert([{ device_id: id, action: 'RAGE QUIT' }])
  }

  // Filter for PC/PS5 views
  const filteredHardware = hardware.filter(item => item.type === view)

  return (
    <div className="container">
      <h1 onClick={() => setView('HOME')} style={{cursor: 'pointer'}}>THE ARENA 🎮</h1>
      
      {/* 1. HOME SCREEN */}
      {view === 'HOME' && (
        <div className="home-menu">
          <p className="subtitle">CHOOSE YOUR PATH</p>
          <div className="menu-grid">
            <div className="menu-card pc" onClick={() => setView('PC')}>
              <div className="icon">🖥️</div>
              <h2>PC GAMING</h2>
            </div>
            
            <div className="menu-card ps5" onClick={() => setView('PS5')}>
              <div className="icon">🎮</div>
              <h2>PLAYSTATION</h2>
            </div>

            <div className="menu-card history" onClick={openHistory}>
              <div className="icon">📜</div>
              <h2>HISTORY LOGS</h2>
            </div>
          </div>
        </div>
      )}

      {/* 2. HISTORY SCREEN */}
      {view === 'HISTORY' && (
        <div className="history-screen">
          <button className="back-btn" onClick={() => setView('HOME')}>⬅ BACK TO MENU</button>
          <h2 className="section-title">RECENT ACTIVITY LOG</h2>
          
          <div className="log-terminal">
            {history.length === 0 ? <p>No records found.</p> : history.map((log) => (
              <div key={log.id} className="log-entry">
                <span className="log-time">{new Date(log.timestamp).toLocaleTimeString()}</span>
                <span className={`log-action ${log.action === 'SECURED' ? 'green' : 'red'}`}>
                  {log.action}
                </span>
                <span className="log-device"> :: {log.device_id}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. BOOKING GRIDS (PC or PS5) */}
      {(view === 'PC' || view === 'PS5') && (
        <div className="booking-screen">
          <button className="back-btn" onClick={() => setView('HOME')}>⬅ BACK TO MENU</button>
          
          <div className="grid">
            {filteredHardware.map((item) => (
              <div key={item.id} className={`card ${item.status}`}>
                <div className="icon">{item.type === 'PC' ? '🖥️' : '🎮'}</div>
                <h2>{item.id}</h2>
                <div className="status-badge">{item.status.toUpperCase()}</div>
                
                {item.status === 'open' ? (
                  <button onClick={() => bookSeat(item.id)} className="btn book">SECURE SEAT</button>
                ) : (
                  <button onClick={() => releaseSeat(item.id)} className="btn reset">RAGE QUIT</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default App