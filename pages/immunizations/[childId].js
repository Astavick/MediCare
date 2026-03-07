import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { collection, addDoc, getDocs, query, where, doc, getDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'
import Link from 'next/link'

const NATIONAL_SCHEDULE = [
  { vaccine: 'BCG', ageOffsetDays: 0, description: 'At birth' },
  { vaccine: 'OPV 0', ageOffsetDays: 0, description: 'At birth' },
  { vaccine: 'OPV 1', ageOffsetDays: 42, description: '6 weeks' },
  { vaccine: 'DPT-HepB-Hib 1', ageOffsetDays: 42, description: '6 weeks' },
  { vaccine: 'PCV 1', ageOffsetDays: 42, description: '6 weeks' },
  { vaccine: 'Vitamin A 1', ageOffsetDays: 42, description: '6 weeks' },
  { vaccine: 'OPV 2', ageOffsetDays: 70, description: '10 weeks' },
  { vaccine: 'DPT-HepB-Hib 2', ageOffsetDays: 70, description: '10 weeks' },
  { vaccine: 'PCV 2', ageOffsetDays: 70, description: '10 weeks' },
  { vaccine: 'OPV 3', ageOffsetDays: 98, description: '14 weeks' },
  { vaccine: 'DPT-HepB-Hib 3', ageOffsetDays: 98, description: '14 weeks' },
  { vaccine: 'IPV', ageOffsetDays: 98, description: '14 weeks' },
  { vaccine: 'PCV 3', ageOffsetDays: 98, description: '14 weeks' },
  { vaccine: 'Measles 1', ageOffsetDays: 274, description: '9 months' },
  { vaccine: 'Measles 2', ageOffsetDays: 548, description: '18 months' },
  { vaccine: 'Vitamin A 2', ageOffsetDays: 548, description: '18 months' },
]

function getVaccineStatus(milestone, records, dateOfBirth) {
  const today = new Date()
  const dob = new Date(dateOfBirth)
  const dueDate = new Date(dob)
  dueDate.setDate(dueDate.getDate() + milestone.ageOffsetDays)
  const record = records.find(r => r.vaccineName === milestone.vaccine && r.status === 'Completed')
  if (record) return { status: 'Completed', dueDate, dateAdministered: record.dateAdministered }
  const diffDays = Math.floor((dueDate - today) / (1000 * 60 * 60 * 24))
  if (today > dueDate) return { status: 'Overdue', dueDate }
  if (diffDays <= 14) return { status: 'Upcoming', dueDate }
  return { status: 'Pending', dueDate }
}

export default function Immunizations() {
  const router = useRouter()
  const { childId } = router.query
  const [child, setChild] = useState(null)
  const [records, setRecords] = useState([])
  const [vaccineName, setVaccineName] = useState('')
  const [dateAdministered, setDateAdministered] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showForm, setShowForm] = useState(false)

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      if (!u) router.push('/')
    })
    return () => unsubscribe()
  }, [])

  useEffect(() => {
    if (childId) {
      fetchChild()
      fetchRecords()
    }
  }, [childId])

  async function fetchChild() {
    const docRef = doc(db, 'children', childId)
    const docSnap = await getDoc(docRef)
    if (docSnap.exists()) {
      setChild({ id: docSnap.id, ...docSnap.data() })
    }
  }

  async function fetchRecords() {
    const q = query(collection(db, 'immunizations'), where('childId', '==', childId))
    const snapshot = await getDocs(q)
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    setRecords(list)
  }

  async function handleAddRecord(e) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (child && dateAdministered < child.dateOfBirth) {
      setError('Date administered cannot be before the child\'s date of birth.')
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      await addDoc(collection(db, 'immunizations'), {
        childId,
        vaccineName,
        dateAdministered,
        status: 'Completed',
        createdAt: serverTimestamp()
      })
      setSuccess('Immunization record saved!')
      setVaccineName('')
      setDateAdministered('')
      setShowForm(false)
      fetchRecords()
    } catch (err) {
      setError('Failed to save record. Please try again.')
    }
    setLoading(false)
  }

  const vaccineProgress = child
    ? NATIONAL_SCHEDULE.map(m => ({ ...m, ...getVaccineStatus(m, records, child.dateOfBirth) }))
    : []

  const completed = vaccineProgress.filter(v => v.status === 'Completed').length
  const overdue = vaccineProgress.filter(v => v.status === 'Overdue').length
  const upcoming = vaccineProgress.filter(v => v.status === 'Upcoming').length
  const total = NATIONAL_SCHEDULE.length
  const progressPercent = Math.round((completed / total) * 100)

  function getBadgeStyle(status) {
    switch (status) {
      case 'Completed': return 'bg-green-100 text-green-700'
      case 'Overdue': return 'bg-red-100 text-red-700'
      case 'Upcoming': return 'bg-amber-100 text-amber-700'
      default: return 'bg-gray-100 text-gray-500'
    }
  }

  function getBadgeIcon(status) {
    switch (status) {
      case 'Completed': return '✓'
      case 'Overdue': return '⚠'
      case 'Upcoming': return '📅'
      default: return '○'
    }
  }

  return (
    <div className="min-h-screen bg-blue-50">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white; }
        }
      `}</style>

      <nav className="bg-white shadow px-6 py-4 flex justify-between items-center no-print">
        <h1 className="text-xl font-bold text-blue-900">MediCare</h1>
        <Link href="/children" className="text-sm text-blue-600 hover:underline">
          Back to Children
        </Link>
      </nav>

      <div className="max-w-2xl mx-auto p-6">

        <div className="flex justify-between items-center mb-1">
          <h2 className="text-2xl font-bold text-blue-900">Immunization Passport</h2>
          <button
            onClick={() => window.print()}
            className="no-print bg-blue-700 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-800 transition"
          >
            Export PDF
          </button>
        </div>

        {child && (
          <p className="text-gray-500 mb-6">{child.fullName} · DOB: {child.dateOfBirth}</p>
        )}

        {child && (
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-green-50 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-green-700">{completed}</p>
              <p className="text-sm text-green-600">Completed</p>
            </div>
            <div className="bg-red-50 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-red-700">{overdue}</p>
              <p className="text-sm text-red-600">Overdue</p>
            </div>
            <div className="bg-amber-50 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-amber-700">{upcoming}</p>
              <p className="text-sm text-amber-600">Upcoming</p>
            </div>
          </div>
        )}

        {child && (
          <div className="bg-white rounded-2xl shadow p-6 mb-6">
            <div className="flex justify-between items-center mb-2">
              <p className="text-sm font-medium text-gray-700">Overall Progress</p>
              <p className="text-sm font-bold text-blue-700">{completed} / {total} vaccines</p>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-4">
              <div
                className="bg-blue-600 h-4 rounded-full transition-all"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-500 mt-1 text-right">{progressPercent}% complete</p>
          </div>
        )}

        <div className="no-print mb-6">
          <button
            onClick={() => setShowForm(!showForm)}
            className="w-full bg-blue-700 text-white py-2 rounded-lg font-semibold hover:bg-blue-800 transition"
          >
            {showForm ? 'Cancel' : '+ Log a Vaccine'}
          </button>
        </div>

        {showForm && (
          <div className="bg-white rounded-2xl shadow p-6 mb-6 no-print">
            <h3 className="text-lg font-bold text-blue-900 mb-4">Log Administered Vaccine</h3>
            <form onSubmit={handleAddRecord} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Vaccine</label>
                <select
                  value={vaccineName}
                  onChange={(e) => setVaccineName(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">-- Select vaccine --</option>
                  {NATIONAL_SCHEDULE.map((m) => (
                    <option key={m.vaccine} value={m.vaccine}>
                      {m.vaccine} ({m.description})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date Administered</label>
                <input
                  type="date"
                  value={dateAdministered}
                  onChange={(e) => setDateAdministered(e.target.value)}
                  min={child ? child.dateOfBirth : ''}
                  max={new Date().toISOString().split('T')[0]}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              {error && <p className="text-red-500 text-sm">{error}</p>}
              {success && <p className="text-green-500 text-sm">{success}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-green-600 text-white py-2 rounded-lg font-semibold hover:bg-green-700 transition disabled:opacity-50"
              >
                {loading ? 'Saving...' : 'Save Record'}
              </button>
            </form>
          </div>
        )}

        {child && (
          <div className="bg-white rounded-2xl shadow p-6">
            <h3 className="text-lg font-bold text-blue-900 mb-4">Full Vaccination Schedule</h3>
            <div className="space-y-3">
              {vaccineProgress.map((vaccine, i) => (
                <div key={i} className="border border-gray-100 rounded-lg p-4 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-blue-900">{vaccine.vaccine}</p>
                    <p className="text-xs text-gray-400">Due: {vaccine.description}</p>
                    {vaccine.status === 'Completed' && vaccine.dateAdministered && (
                      <p className="text-xs text-green-600">Given: {vaccine.dateAdministered}</p>
                    )}
                    {vaccine.status === 'Overdue' && (
                      <p className="text-xs text-red-500">Was due: {vaccine.dueDate.toLocaleDateString()}</p>
                    )}
                    {vaccine.status === 'Upcoming' && (
                      <p className="text-xs text-amber-500">Due on: {vaccine.dueDate.toLocaleDateString()}</p>
                    )}
                  </div>
                  <span className={`text-xs font-medium px-3 py-1 rounded-full ${getBadgeStyle(vaccine.status)}`}>
                    {getBadgeIcon(vaccine.status)} {vaccine.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}