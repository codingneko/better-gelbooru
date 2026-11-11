import { Component } from '@angular/core';
import { Images } from '../../components/images/images';
import { Gelbooru } from '../../services/gelbooru';

@Component({
  imports: [Images],
  selector: 'app-index',
  styleUrl: './index.scss',
  templateUrl: './index.html',
})
export class Index {
  constructor(readonly gelbooru: Gelbooru) {}
}
