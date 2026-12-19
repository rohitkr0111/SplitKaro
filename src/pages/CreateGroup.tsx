import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { useToast } from '../components/Toast';
import { useAuth } from '../auth';
import { Plus, X, ArrowLeft, Users } from 'lucide-react';
import { isValidIdentifier, doesMemberMatchUser } from '../lib/auth-helpers';

const GROUP_EMOJIS = ['✈️','🏖️','🏔️','🎉','🍕','🏕️','🎭','🚀','💼','🎓','🏠','🎸','⚽','🎮','🛍️','🌍'];

export const CreateGroup: React.FC = () => {
  const navigate = useNavigate();
  const createGroup = useStore((s) => s.createGroup);
  const { showToast } = useToast();
  const { session, identifier, displayName } = useAuth();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [emoji, setEmoji] = useState('✈️');
  const [members, setMembers] = useState([
    { name: displayName || 'You', phone: identifier || '' },
    { name: '', phone: '' }
  ]);
  const [error, setError] = useState('');

  const addMember = () => setMembers([...members, { name: '', phone: '' }]);
  const removeMember = (i: number) => { if (members.length > 2) setMembers(members.filter((_, idx) => idx !== i)); };
  const updateMember = (i: number, field: 'name' | 'phone', value: string) => {
    const next = [...members];
    next[i] = { ...next[i], [field]: value };
    setMembers(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Group name is required');
    
    const valid = members
      .map((m) => ({ name: m.name.trim(), phone: m.phone.trim() }))
      .filter((m) => m.name || m.phone);

    if (valid.length < 2) return setError('Add at least 2 members');
    if (valid.some((m) => !m.name || !isValidIdentifier(m.phone))) {
      return setError('Every member needs a name and a valid email or mobile number');
    }
    if (!valid.some((m) => doesMemberMatchUser(m.phone, session?.user))) {
      return setError('Include your signed-in email or phone number so you have access to this group');
    }

    // Check for duplicate identifiers
    const normalizedKeys = valid.map((m) => {
      return m.phone.includes('@') ? m.phone.toLowerCase() : m.phone.replace(/\D/g, '');
    });
    if (new Set(normalizedKeys).size !== valid.length) {
      return setError('Member email or mobile numbers must be unique');
    }

    try {
      const gid = await createGroup(name.trim(), description.trim(), emoji, valid);
      showToast(`${emoji} ${name.trim()} created`);
      navigate(`/groups/${gid}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create group');
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate('/groups')}
          className="p-1.5 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-lg font-bold text-gray-900">Create New Group</h1>
          <p className="text-xs text-gray-500">Set up a shared group for your trip, event, or shared apartment</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Basic Details Card */}
        <div className="card p-5">
          <label className="block text-xs font-semibold text-gray-600 mb-2">
            Select an Icon
          </label>
          <div className="flex flex-wrap gap-2 mb-4">
            {GROUP_EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEmoji(e)}
                className={`w-9 h-9 text-lg rounded-lg flex items-center justify-center border transition-all ${
                  emoji === e
                    ? 'border-[#1CC29F] bg-[#1CC29F]/10'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                {e}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Group Name
              </label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Goa Vacation, Apartment 302"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:border-[#1CC29F] focus:ring-1 focus:ring-[#1CC29F] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Description (optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Flight, stay, and food expenses"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:border-[#1CC29F] focus:ring-1 focus:ring-[#1CC29F] outline-none"
              />
            </div>
          </div>
        </div>

        {/* Members Card */}
        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700 uppercase tracking-wide">
              <Users size={14} className="text-[#1CC29F]" />
              <span>Group Members</span>
            </div>
            <button
              type="button"
              onClick={addMember}
              className="text-xs font-semibold text-[#1CC29F] hover:text-[#159C7E] flex items-center gap-1"
            >
              <Plus size={14} /> Add Person
            </button>
          </div>

          <div className="space-y-2">
            {members.map((m, i) => (
              <div key={i} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] sm:grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 items-center border-b border-gray-100 pb-3">
                <span className="row-span-2 sm:row-span-1 text-center text-xs font-semibold text-gray-400">
                  {i + 1}.
                </span>
                <input
                  required
                  type="text"
                  value={m.name}
                  onChange={(e) => updateMember(i, 'name', e.target.value)}
                  placeholder={`Member ${i + 1} Name`}
                  className="w-full min-w-0 col-start-2 px-3 py-3 rounded-lg border border-gray-300 text-sm focus:border-[#1CC29F] focus:ring-1 focus:ring-[#1CC29F] outline-none"
                />
                <input
                  required
                  type="text"
                  value={m.phone}
                  onChange={(e) => updateMember(i, 'phone', e.target.value)}
                  placeholder="Email or Mobile"
                  className="w-full min-w-0 col-start-2 sm:col-start-3 px-3 py-3 rounded-lg border border-gray-300 text-sm focus:border-[#1CC29F] focus:ring-1 focus:ring-[#1CC29F] outline-none"
                />
                {members.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeMember(i)}
                    aria-label={`Remove member ${i + 1}`}
                    className="row-start-1 col-start-3 sm:col-start-4 row-span-2 sm:row-span-1 p-2 text-gray-500 hover:text-red-600 rounded"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>

          <p className="text-[11px] text-gray-400 mt-3">
            Members can log in with their email or phone number to view expenses and balances in real time.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <button type="submit" className="btn-primary w-full py-2.5 text-sm">
          Save Group
        </button>
      </form>
    </div>
  );
};
