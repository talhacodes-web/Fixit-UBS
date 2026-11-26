import { useContext } from 'react'
import { ComplaintContext } from '../context/ComplaintContextValue'

export default function useComplaints() {
  const context = useContext(ComplaintContext)

  if (!context) {
    throw new Error('useComplaints must be used within a ComplaintProvider')
  }

  return context
}
