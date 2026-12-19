import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Users, BarChart3, Plus, LogOut } from 'lucide-react';
import { useAuth } from '../auth';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const { signOut, displayName, identifier } = useAuth();

  const isGroups = location.pathname === '/' || location.pathname.startsWith('/groups');
  const isAnalytics = location.pathname === '/analytics' || location.pathname === '/tracker';

  return (
    <>
      {/* ── Desktop & Tablet Header ── */}
      <header className="safe-top bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          {/* Logo & Desktop Nav Links */}
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2.5">
              <img
                src="/icon.png"
                alt="SplitWise"
                className="w-8 h-8 rounded-lg object-contain"
              />
              <span className="font-bold text-gray-900 tracking-tight text-base">
                SplitWise
              </span>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden sm:flex items-center gap-1">
              <Link
                to="/"
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  isGroups && !isAnalytics
                    ? 'bg-gray-100 text-gray-900'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                <Users size={14} />
                Groups
              </Link>
              <Link
                to="/analytics"
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  isAnalytics
                    ? 'bg-gray-100 text-gray-900'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                <BarChart3 size={14} />
                Monthly Tracker
              </Link>
            </nav>
          </div>

          {/* Right Action buttons */}
          <div className="flex items-center gap-3">
            <Link
              to="/groups/new"
              className="hidden sm:inline-flex items-center gap-1 bg-[#1CC29F] hover:bg-[#159C7E] text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors"
            >
              <Plus size={14} strokeWidth={2.5} />
              Add Group
            </Link>

            {/* User profile & sign out */}
            <div className="flex items-center gap-2 pl-2 border-l border-gray-200">
              <div
                className="w-7 h-7 rounded-full bg-gray-100 text-gray-700 font-bold text-xs flex items-center justify-center border border-gray-200"
                title={identifier}
              >
                {displayName.charAt(0).toUpperCase() || 'U'}
              </div>
              <span
                className="hidden md:inline-block text-xs font-medium text-gray-700 max-w-[120px] truncate"
                title={identifier}
              >
                {displayName}
              </span>
              <button
                onClick={() => void signOut()}
                title="Sign out"
                className="p-1 text-gray-400 hover:text-gray-700 rounded transition-colors"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ── Mobile Native Bottom Bar ── */}
      <nav className="safe-bottom sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 px-6 pt-2 flex items-center justify-around">
        <Link
          to="/"
          className={`flex flex-col items-center gap-1 py-1 transition-colors ${
            isGroups && !isAnalytics ? 'text-[#1CC29F]' : 'text-gray-400 hover:text-gray-700'
          }`}
        >
          <Users size={18} />
          <span className="text-[10px] font-semibold">Groups</span>
        </Link>

        {/* Center Add Action */}
        <Link
          to="/groups/new"
          className="w-10 h-10 -mt-4 bg-[#1CC29F] hover:bg-[#159C7E] text-white rounded-full flex items-center justify-center shadow-md transition-transform active:scale-95"
          title="Add Group"
        >
          <Plus size={20} strokeWidth={2.5} />
        </Link>

        <Link
          to="/analytics"
          className={`flex flex-col items-center gap-1 py-1 transition-colors ${
            isAnalytics ? 'text-[#1CC29F]' : 'text-gray-400 hover:text-gray-700'
          }`}
        >
          <BarChart3 size={18} />
          <span className="text-[10px] font-semibold">Tracker</span>
        </Link>
      </nav>
    </>
  );
};
