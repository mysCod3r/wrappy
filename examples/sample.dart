// Sample file to try Wrappy out.
// Press F5 to open the Extension Development Host, open this folder, put the cursor
// on the name of one of the widgets below, and run cmd+. (Quick Fix).

import 'package:flutter/material.dart';

class SampleWidget extends StatelessWidget {
  const SampleWidget({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text('Hello'),
        Icon(Icons.star),
        Padding(
          padding: const EdgeInsets.all(16.0),
          child: Text('Nested widget'),
        ),
      ],
    );
  }
}
