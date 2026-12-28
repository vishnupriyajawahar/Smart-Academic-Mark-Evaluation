import React from 'react';
import { Badge } from '@/components/ui/badge';

export function StatusBadge({ status }) {
  switch (status) {
    case 'submitted':
      return <Badge variant="success">Submitted</Badge>;
    case 'locked':
      return <Badge variant="lavender">Locked</Badge>;
    case 'draft':
      return <Badge variant="warning">Draft</Badge>;
    case 'Pass':
      return <Badge variant="success">Pass</Badge>;
    case 'At Risk':
      return <Badge variant="danger">At Risk</Badge>;
    case 'active':
      return <Badge variant="success">Active</Badge>;
    case 'inactive':
      return <Badge variant="muted">Inactive</Badge>;
    case 'archived':
      return <Badge variant="outline">Archived</Badge>;
    default:
      return <Badge variant="muted">Pending</Badge>;
  }
}

