import { Link } from 'react-router-dom';
import logo from 'src/assets/images/logos/kepsla-ai.png';
import { styled } from '@mui/material';

const LinkStyled = styled(Link)(() => ({
  height: '70px',
  width: '170px',
  overflow: 'hidden',
  display: 'block',
  marginRight: '30px',
}));

const Logo = () => {
  return (
    <LinkStyled to="/">
      <img src={logo} alt="KePSLA.AI" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
    </LinkStyled>
  );
};

export default Logo;
