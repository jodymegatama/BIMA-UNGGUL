import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Buildings } from 'phosphor-react';
import SidebarProfileCard from './SidebarProfileCard.jsx';

const base = { nama: 'jody', peran: 'Operator', idLabel: 'NSM', idValue: '131235140116', BlokIcon: Buildings, blokLabel: 'Madrasah', blokNilai: 'MIN tes' };

describe('SidebarProfileCard', () => {
  it('inisial, peran, ID sekali, madrasah, lencana', () => {
    render(<SidebarProfileCard {...base} lencana="MI" />);
    expect(screen.getByText('J')).toBeInTheDocument();
    expect(screen.getByText('Operator')).toBeInTheDocument();
    expect(screen.getAllByText('131235140116')).toHaveLength(1);
    expect(screen.getByText('MIN tes')).toBeInTheDocument();
    expect(screen.getByText('MI')).toBeInTheDocument();
  });
  it('tanpa lencana & nama kosong → "?"', () => {
    render(<SidebarProfileCard {...base} nama="" />);
    expect(screen.getByText('?')).toBeInTheDocument();
    expect(screen.queryByText('MI')).toBeNull();
  });
});
