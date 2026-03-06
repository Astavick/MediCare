import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { collection, addDoc, getDocs, query, where, doc, getDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'
import Link from 'next/link'

const NATIONAL_SCHEDULE = [
  { vaccine: 'BCG', ageOffsetMonths: 0 },
  { vaccine: 'OPV 0', ageOffsetMonths: 0 },
  { vaccine: 'OPV 1', ageOffsetMonths: 6 },
  { vaccine: 'DPT-HepB-Hib 1', ageOffsetMonths: 6 },
  { vaccine: 'OPV 2', ageOffsetMonths: 10 },
  { vaccine: 'DPT-HepB-Hib 2', ageOffsetMonths: 10 },
  { vaccine: 'OPV 3', ageOffsetMonths: 14 },
  { vaccine: 'DPT-HepB-Hib 3', ageOffsetMonths: 14 },
  { vaccine: 'IPV', ageOffsetMonths: 14 },
  { vaccine: 'PCV 3', ageOffsetMonths: 14 },
  { vaccine: 'Measles 1', ageOffsetMonths: 9 },
  { vaccine: 'Vitamin A 1', ageOffsetMonths: 6 },
  { vaccine: 'Measles 2', ageOffsetMonths: 18 },
  { vaccine: 'Vitamin A 2', ageOffsetMonths: 18 },
]

function checkAlerts(dateOfBirth, records) {
  const today = new Date()
  const alerts = []
  NATIONAL_SCHEDULE.forEach((milestone) => {
    const dob = new Date(dateOfBirth)
    const dueDate = new Date(dob)
    dueDate.setMonth(dueDate.getMonth() + milestone.ageOffsetMonths)
    const record = records.find(r => r.vaccineName === milestone.vaccine && r.status === 'Completed')
    if (!record) {
      const diffDays = Math.floor((dueDate - today) / (1000 * 60 * 60 * 24))
      if (today > dueDate) {
        alerts.push({ type: 'OVERDUE', vaccine: milestone.vaccine })
      } else if (diffDays <= 14) {
        alerts.push({ type: 'UPCOMING', vaccine: milestone.vaccine })
      }
    }
  })
  return alerts
}

export default function Immunizations() {
  const router = useRouter()
  const { childId } = router.query
  const [child, setChild] = useState(null)
  const [records, setRecords] = useState([])
  const [alerts, setAlerts] = useState([])
  const [vaccineName, setVaccineName] = useState('')
  const [dateAdministered, setDateAdministered] = useState('')
  const [status, setStatus] = useState('Completed')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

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

  useEffect(() => {
    if (child && records) {
      const generatedAlerts = checkAlerts(child.dateOfBirth, records)
      setAlerts(generatedAlerts)
    }
  }, [child, records])

  async function handleAddRecord(e) {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      await addDoc(collection(db, 'immunizations'), {
        childId,
        vaccineName,
        dateAdministered,
        status,
        createdAt: serverTimestamp()
      })
      setSuccess('Immunization record added!')
      setVaccineName('')
      setDateAdministered('')
      setStatus('Completed')
      fetchRecords()
    } catch (err) {
      setError('Failed to add record. Please try again.')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-blue-50">
      <nav className="bg-white shadow px-6 py-4 flex justify-between items-center">
        <h1 className="text-xl font-bold text-blue-900">MediCare</h1>
        <Link href="/children" className="text-sm text-blue-600 hover:underline">
          Back to Children
        </Link>
      </nav>

      <div className="max-w-2xl mx-auto p-6">
        <h2 className="text-2xl font-bold text-blue-900 mb-1">
          Immunization Records
        </h2>
        {child && (
          <p className="text-gray-500 mb-6">{child.fullName} · DOB: {child.dateOfBirth}</p>
        )}

        {alerts.length > 0 && (
          <div className="mb-6 space-y-2">
            {alerts.map((alert, i) => (
              <div key={i} className={`rounded-lg px-4 py-3 text-sm font-medium ${alert.type === 'OVERDUE' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                {alert.type === 'OVERDUE' ? '⚠ OVERDUE' : '📅 UPCOMING'}: {alert.vaccine}
              </div>
            ))}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow p-6 mb-8">
          <h3 className="text-lg font-bold text-blue-900 mb-4">Log Immunization</h3>
          <form onSubmit={handleAddRecord} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Vaccine Name</label>
              <select
                value={vaccineName}
                onChange={(e) => setVaccineName(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">-- Select vaccine --</option>
                {NATIONAL_SCHEDULE.map((m) => (
                  <option key={m.vaccine} value={m.vaccine}>{m.vaccine}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date Administered</label>
              <input
                type="date"
                value={dateAdministered}
                onChange={(e) => setDateAdministered(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Completed">Completed</option>
                <option value="Pending">Pending</option>
              </select>
            </div>

            {error && <p className="text-red-500 text-sm">{error}</p>}
            {success && <p className="text-green-500 text-sm">{success}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-700 text-white py-2 rounded-lg font-semibold hover:bg-blue-800 transition disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save Record'}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl shadow p-6">
          <h3 className="text-lg font-bold text-blue-900 mb-4">Immunization History</h3>
          {records.length === 0 ? (
            <p className="text-gray-500 text-sm">No records yet.</p>
          ) : (
            <div className="space-y-3">
              {records.map((record) => (
                <div key={record.id} className="border border-gray-200 rounded-lg p-4 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-blue-900">{record.vaccineName}</p>
                    <p className="text-sm text-gray-500">{record.dateAdministered}</p>
                  </div>
                  <span className={`text-xs font-medium px-3 py-1 rounded-full ${record.status === 'Completed' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                    {record.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}