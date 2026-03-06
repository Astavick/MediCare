import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { collection, addDoc, getDocs, query, where, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import Link from 'next/link'

export default function Children() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [fullName, setFullName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [gender, setGender] = useState('')
  const [children, setChildren] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      if (!u) {
        router.push('/')
      } else {
        setUser(u)
        fetchChildren(u.uid)
      }
    })
    return () => unsubscribe()
  }, [])

  async function fetchChildren(uid) {
    const q = query(collection(db, 'children'), where('guardianId', '==', uid))
    const snapshot = await getDocs(q)
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    setChildren(list)
  }

  async function handleAddChild(e) {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      await addDoc(collection(db, 'children'), {
        guardianId: user.uid,
        fullName,
        dateOfBirth,
        gender,
        createdAt: serverTimestamp()
      })
      setSuccess('Child added successfully!')
      setFullName('')
      setDateOfBirth('')
      setGender('')
      fetchChildren(user.uid)
    } catch (err) {
      setError('Failed to add child. Please try again.')
    }
    setLoading(false)
  }

  function calculateAge(dob) {
    const today = new Date()
    const birth = new Date(dob)
    const months = (today.getFullYear() - birth.getFullYear()) * 12 + (today.getMonth() - birth.getMonth())
    if (months < 12) return `${months} month${months !== 1 ? 's' : ''}`
    const years = Math.floor(months / 12)
    return `${years} year${years !== 1 ? 's' : ''}`
  }

  return (
    <div className="min-h-screen bg-blue-50">
      <nav className="bg-white shadow px-6 py-4 flex justify-between items-center">
        <h1 className="text-xl font-bold text-blue-900">MediCare</h1>
        <Link href="/dashboard" className="text-sm text-blue-600 hover:underline">
          Back to Dashboard
        </Link>
      </nav>

      <div className="max-w-2xl mx-auto p-6">
        <h2 className="text-2xl font-bold text-blue-900 mb-6">My Children</h2>

        <div className="bg-white rounded-2xl shadow p-6 mb-8">
          <h3 className="text-lg font-bold text-blue-900 mb-4">Add a Child</h3>
          <form onSubmit={handleAddChild} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Child's full name"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">-- Select gender --</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {error && <p className="text-red-500 text-sm">{error}</p>}
            {success && <p className="text-green-500 text-sm">{success}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-700 text-white py-2 rounded-lg font-semibold hover:bg-blue-800 transition disabled:opacity-50"
            >
              {loading ? 'Adding...' : 'Add Child'}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl shadow p-6">
          <h3 className="text-lg font-bold text-blue-900 mb-4">Children List</h3>
          {children.length === 0 ? (
            <p className="text-gray-500 text-sm">No children added yet.</p>
          ) : (
            <div className="space-y-3">
              {children.map((child) => (
                <div key={child.id} className="border border-gray-200 rounded-lg p-4 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-blue-900">{child.fullName}</p>
                    <p className="text-sm text-gray-500">{child.gender} · Age: {calculateAge(child.dateOfBirth)}</p>
                  </div>
                  <Link href={`/immunizations/${child.id}`} className="text-sm text-blue-600 hover:underline font-medium">
                    View Immunizations →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}