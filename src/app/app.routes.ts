import { Routes } from '@angular/router';
import { Index } from './views/index/index';
import { Image } from './views/image/image';
import { Login } from './views/login/login';

export const routes: Routes = [
  { path: '', component: Index },
  { path: 'login', component: Login },
  { path: 'image/:id', component: Image },
];
