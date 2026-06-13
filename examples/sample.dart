// Wrappy'yi denemek için örnek dosya.
// F5 ile Extension Development Host'u aç, bu klasörü aç, aşağıdaki bir widget'ın
// adının üzerine imleci koy ve cmd+. (Quick Fix) yap.

import 'package:flutter/material.dart';

class SampleWidget extends StatelessWidget {
  const SampleWidget({super.key});

  @override
  Widget build(BuildContext context) {
    return MxPadding.md(
      child: Column(
        children: [
          Text('Merhaba'),
          Icon(Icons.star),
          Padding(
            padding: const EdgeInsets.all(16.0),
            child: Text('İç içe widget'),
          ),
        ],
      ),
    );
  }
}
