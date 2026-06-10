import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Activity, Brain, Shield, Zap, Clock, Users, ArrowRight, CheckCircle, Star, Lock, ChevronRight } from 'lucide-react'

const fadeUp = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.4 } } }
const stagger = { show: { transition: { staggerChildren: 0.1 } } }

const FEATURES = [
  { icon: Zap,    color: 'blue',    title: 'Realtime Slot Booking',      desc: 'Live slot availability with distributed Redis locking — no double bookings, ever.' },
  { icon: Brain,  color: 'violet',  title: 'AI-Assisted Prioritization', desc: 'ML models predict urgency, wait time, and specialist recommendations instantly.' },
  { icon: Users,  color: 'cyan',    title: 'Live Queue Coordination',    desc: 'WebSocket-powered queue keeps patients and doctors in perfect realtime sync.' },
  { icon: Shield, color: 'emerald', title: 'Distributed Locking',        desc: 'Redis SET NX EX prevents race conditions across all concurrent booking requests.' },
  { icon: Clock,  color: 'amber',   title: 'Smart Scheduling',           desc: 'AI wait-time prediction and priority scheduling based on clinical urgency.' },
  { icon: Lock,   color: 'pink',    title: 'Secure & Compliant',         desc: 'JWT auth, role-based access, and encrypted data throughout the platform.' },
]

const STEPS = [
  { n: '01', title: 'Search & Select',  desc: 'Find doctors by specialty, availability, and AI-predicted wait times.' },
  { n: '02', title: 'AI Urgency Check', desc: 'Our AI assesses symptoms and assigns a priority score in milliseconds.' },
  { n: '03', title: 'Instant Booking',  desc: 'Distributed lock reserves your slot atomically — confirmed in under a second.' },
  { n: '04', title: 'Live Updates',     desc: 'WebSocket push keeps you updated on queue position in realtime.' },
]

const DOCTORS = [
  { name: 'Dr. Sarah Chen',    spec: 'Cardiologist',  exp: '12 yrs', rating: 4.9, avail: true,  g: 'from-blue-500 to-cyan-400' },
  { name: 'Dr. Marcus Reid',   spec: 'Neurologist',   exp: '8 yrs',  rating: 4.8, avail: false, g: 'from-violet-500 to-purple-400' },
  { name: 'Dr. Priya Sharma',  spec: 'Dermatologist', exp: '10 yrs', rating: 4.9, avail: true,  g: 'from-emerald-500 to-teal-400' },
  { name: 'Dr. James O\'B.',   spec: 'Orthopedist',   exp: '15 yrs', rating: 4.7, avail: false, g: 'from-orange-500 to-amber-400' },
]

const STATS = [
  { label: 'Appointments Today', value: '2,847', color: 'text-blue-600' },
  { label: 'Doctors Online',     value: '124',   color: 'text-emerald-600' },
  { label: 'Avg Wait Time',      value: '8 min', color: 'text-cyan-600' },
  { label: 'Emergencies Handled',value: '38',    color: 'text-red-500' },
]

const ICON_COLORS = {
  blue: 'bg-blue-50 text-blue-600', violet: 'bg-violet-50 text-violet-600',
  cyan: 'bg-cyan-50 text-cyan-600', emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600', pink: 'bg-pink-50 text-pink-600',
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white overflow-x-hidden">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-xl flex items-center justify-center">
              <Activity className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-gray-900 text-lg">EasyDoc</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm font-medium text-gray-600 hover:text-gray-900 px-4 py-2 rounded-xl hover:bg-gray-100 transition-all">Sign in</Link>
            <Link to="/register" className="btn-primary text-sm">Get Started</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative min-h-[88vh] flex items-center overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/50 to-cyan-50/30">
        <div className="absolute top-16 right-16 w-96 h-96 bg-blue-200/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-16 left-8 w-72 h-72 bg-cyan-200/25 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-6 py-20 grid lg:grid-cols-2 gap-16 items-center relative z-10">
          <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-8">
            <motion.div variants={fadeUp}>
              <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full mb-6">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute h-full w-full rounded-full bg-blue-400 opacity-75" />
                  <span className="relative rounded-full h-1.5 w-1.5 bg-blue-600" />
                </span>
                AI-Powered · Distributed · Realtime
              </span>
              <h1 className="text-5xl lg:text-6xl font-extrabold text-gray-900 leading-[1.1] tracking-tight">
                Healthcare<br />
                <span className="bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 bg-clip-text text-transparent">Scheduling,</span>
                <br />Reimagined.
              </h1>
            </motion.div>

            <motion.p variants={fadeUp} className="text-xl text-gray-500 leading-relaxed max-w-lg">
              A distributed telemedicine platform with AI-assisted prioritization, realtime slot coordination, and intelligent scheduling at scale.
            </motion.p>

            <motion.div variants={fadeUp} className="flex items-center gap-4 flex-wrap">
              <Link to="/register" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold px-7 py-3.5 rounded-2xl text-base transition-all duration-200 shadow-lg shadow-blue-200 hover:shadow-blue-300 hover:-translate-y-0.5">
                Book Appointment <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/login" className="inline-flex items-center gap-2 text-gray-600 hover:text-blue-600 font-semibold text-base transition-colors">
                Sign In <ChevronRight className="w-4 h-4" />
              </Link>
            </motion.div>

            <motion.div variants={fadeUp} className="flex items-center gap-6 flex-wrap">
              {['No double bookings', 'AI wait-time prediction', 'Live queue updates'].map(f => (
                <div key={f} className="flex items-center gap-1.5 text-sm text-gray-500">
                  <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" /> {f}
                </div>
              ))}
            </motion.div>
          </motion.div>

          {/* Live queue card */}
          <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.5 }} className="hidden lg:block">
            <div className="card p-6 shadow-2xl shadow-blue-100 animate-float space-y-3 relative">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <span className="font-bold text-gray-900 text-sm">Live Queue Status</span>
                <span className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold bg-emerald-50 px-2.5 py-1 rounded-full">
                  <span className="relative flex h-1.5 w-1.5"><span className="animate-ping absolute h-full w-full rounded-full bg-emerald-400 opacity-75" /><span className="relative rounded-full h-1.5 w-1.5 bg-emerald-500" /></span>
                  Live
                </span>
              </div>
              {[
                { pos: 1, name: 'Sarah M.',  wait: '2 min',  urg: 'EMERGENCY', c: 'red' },
                { pos: 2, name: 'John D.',   wait: '8 min',  urg: 'NORMAL',    c: 'amber' },
                { pos: 3, name: 'Priya K.',  wait: '15 min', urg: 'ROUTINE',   c: 'emerald' },
              ].map((p, i) => (
                <motion.div key={p.name} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 + i * 0.1 }}
                  className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                  <span className="text-base font-black text-gray-200 w-5">#{p.pos}</span>
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center text-white text-xs font-bold">{p.name[0]}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-gray-900">{p.name}</p>
                    <p className="text-xs text-gray-400">~{p.wait} wait</p>
                  </div>
                  <span className={`badge text-xs ${p.c === 'red' ? 'bg-red-100 text-red-700' : p.c === 'amber' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{p.urg}</span>
                </motion.div>
              ))}
              <div className="p-3 bg-blue-50 rounded-xl border border-blue-100 flex items-center gap-2">
                <Lock className="w-3 h-3 text-blue-600 flex-shrink-0" />
                <span className="text-xs text-blue-700 font-medium">Redis lock acquired · Slot #A12 reserved</span>
              </div>
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}
                className="absolute -top-4 -right-4 card px-3 py-2 shadow-lg flex items-center gap-1.5 border border-violet-100">
                <Brain className="w-3.5 h-3.5 text-violet-600" />
                <span className="text-xs font-bold text-gray-700">AI Score: 94</span>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats bar */}
      <section className="py-10 bg-white border-y border-gray-100">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-2 lg:grid-cols-4 gap-8">
          {STATS.map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }} className="text-center">
              <div className={`text-3xl font-extrabold ${s.color} mb-1`}>{s.value}</div>
              <div className="text-sm text-gray-500">{s.label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
            <h2 className="text-4xl font-extrabold text-gray-900 mb-4">Built for distributed scale</h2>
            <p className="text-lg text-gray-500 max-w-2xl mx-auto">Every feature engineered for concurrency, reliability, and realtime coordination.</p>
          </motion.div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((f, i) => (
              <motion.div key={f.title} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.07 }}
                whileHover={{ y: -4 }} className="card p-6 card-hover">
                <div className={`w-11 h-11 rounded-2xl ${ICON_COLORS[f.color]} flex items-center justify-center mb-4`}>
                  <f.icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-gray-900 mb-2">{f.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
            <h2 className="text-4xl font-extrabold text-gray-900 mb-4">How EasyDoc works</h2>
            <p className="text-lg text-gray-500">From symptom input to confirmed appointment in seconds.</p>
          </motion.div>
          <div className="grid md:grid-cols-4 gap-8">
            {STEPS.map((s, i) => (
              <motion.div key={s.n} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} className="text-center">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white font-black text-sm flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-200">{s.n}</div>
                <h3 className="font-bold text-gray-900 mb-2">{s.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Doctors */}
      <section className="py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
            <h2 className="text-4xl font-extrabold text-gray-900 mb-4">World-class specialists</h2>
          </motion.div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {DOCTORS.map((d, i) => (
              <motion.div key={d.name} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
                whileHover={{ y: -4 }} className="card p-5 card-hover text-center">
                <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${d.g} flex items-center justify-center mx-auto mb-4 text-white text-lg font-black`}>
                  {d.name.split(' ').slice(0, 2).map(n => n[0]).join('')}
                </div>
                <h3 className="font-bold text-gray-900 text-sm mb-0.5">{d.name}</h3>
                <p className="text-xs text-gray-500 mb-2">{d.spec} · {d.exp}</p>
                <div className="flex items-center justify-center gap-1 mb-3">
                  <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                  <span className="text-xs font-bold text-gray-700">{d.rating}</span>
                </div>
                <span className={`badge text-xs ${d.avail ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                  {d.avail ? '● Available now' : 'Next slot today'}
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 bg-gradient-to-br from-blue-600 via-blue-700 to-cyan-600">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="space-y-6">
            <h2 className="text-4xl lg:text-5xl font-extrabold text-white leading-tight">Ready for intelligent healthcare scheduling?</h2>
            <p className="text-xl text-blue-100">Join thousands getting AI-prioritized care with zero wait-time surprises.</p>
            <Link to="/register" className="inline-flex items-center gap-2 bg-white text-blue-700 font-bold px-8 py-4 rounded-2xl text-base hover:bg-blue-50 transition-all shadow-xl hover:-translate-y-0.5">
              Get Started Free <ArrowRight className="w-5 h-5" />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-950 text-gray-500 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-lg flex items-center justify-center">
              <Activity className="w-3 h-3 text-white" />
            </div>
            <span className="text-white font-bold text-sm">EasyDoc</span>
            <span className="text-xs ml-2">AI-Assisted Distributed Telemedicine</span>
          </div>
          <div className="flex items-center gap-6 text-xs">
            {['Privacy', 'Terms', 'Security', 'Status'].map(l => (
              <a key={l} href="#" className="hover:text-white transition-colors">{l}</a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
