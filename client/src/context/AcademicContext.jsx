import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from './AuthContext';
import { DEFAULT_ASSESSMENT_RULES } from '@/lib/marksCalculator';

const AcademicContext = createContext(null);

export function AcademicProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const isStaffOrAdmin = user?.role === 'admin' || user?.role === 'staff';
  const [academicYears, setAcademicYears] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [settings, setSettings] = useState({
    collegeName: 'Erode Arts and Science College',
    collegeCode: 'EASC',
    collegeSubtitle: 'Internal Assessment Portal',
    departments: ['Computer Science', 'Information Technology'],
    allowStaffEditAfterSubmit: true,
    requireReasonForSubmittedEdit: true,
    assessmentRules: DEFAULT_ASSESSMENT_RULES,
  });
  const [loading, setLoading] = useState(false);

  const refreshAcademicData = useCallback(async () => {
    if (!isAuthenticated || !isStaffOrAdmin) return;
    setLoading(true);
    try {
      const [yearsRes, semRes, setRes] = await Promise.all([
        api.get('/academic/years'),
        api.get('/academic/semesters'),
        api.get('/settings'),
      ]);
      setAcademicYears(yearsRes.data || []);
      setSemesters(semRes.data || []);
      if (setRes.data) setSettings(setRes.data);
    } catch (err) {
      console.error('Failed to load academic context:', err.message);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, isStaffOrAdmin]);

  useEffect(() => {
    if (isAuthenticated && isStaffOrAdmin) {
      refreshAcademicData();
    } else {
      setAcademicYears([]);
      setSemesters([]);
    }
  }, [isAuthenticated, isStaffOrAdmin, refreshAcademicData]);

  const currentYear = academicYears.find((y) => y.isCurrent) || academicYears[0] || null;
  const currentSemester =
    semesters.find((s) => s.isCurrent) ||
    semesters.find((s) => (s.academicYear?._id || s.academicYear) === currentYear?._id) ||
    semesters[0] ||
    null;

  return (
    <AcademicContext.Provider
      value={{
        academicYears,
        semesters,
        settings,
        rules: settings?.assessmentRules || DEFAULT_ASSESSMENT_RULES,
        currentYear,
        currentSemester,
        loading,
        refreshAcademicData,
        setSettings,
      }}
    >
      {children}
    </AcademicContext.Provider>
  );
}

export function useAcademic() {
  const ctx = useContext(AcademicContext);
  if (!ctx) throw new Error('useAcademic must be used inside AcademicProvider');
  return ctx;
}

