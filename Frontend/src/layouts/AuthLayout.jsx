import Logo from '../components/Logo'

export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <div className="mx-auto max-w-7xl px-5 py-6 lg:px-8">
        <Logo />
      </div>
      <div className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-8">
          {children}
        </div>
      </div>
    </div>
  )
}
