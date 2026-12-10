import React from 'react';
import Menuitems from './MenuItems';
import { useLocation } from 'react-router';
import { Box, List } from '@mui/material';
import NavItem from './NavItem';
import NavGroup from './NavGroup/NavGroup';
import { useSelector } from 'react-redux';

const SidebarItems = () => {
  const { userInfo } = useSelector((state) => state.auth);
  const { pathname } = useLocation();
  const pathDirect = pathname;

  return (
    <Box sx={{ px: 3 }}>
      <List sx={{ pt: 0 }} className="sidebarNav">
        {Menuitems.map((item) => {
          // Candidate users cannot access Admin/Judge management items
          if (
            userInfo.role === 'candidate' &&
            ['Create Exam', 'Add Questions', 'Exam Logs', 'Candidates'].includes(item.title)
          ) {
            return null;
          }
          // {/********SubHeader**********/}
          if (item.subheader) {
            if (userInfo.role === 'candidate' && item.subheader === 'Admin/Judge') {
              return null;
            }

            return <NavGroup item={item} key={item.subheader} />;

            // {/********If Sub Menu**********/}
            /* eslint no-else-return: "off" */
          } else {
            return <NavItem item={item} key={item.id} pathDirect={pathDirect} />;
          }
        })}
      </List>
    </Box>
  );
};
export default SidebarItems;
