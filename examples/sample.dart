// Sample file to try Wrappy out.
// Press F5 to open the Extension Development Host, open this folder, put the cursor
// on the name of one of the widgets below, and run cmd+. (Quick Fix).

import 'package:flutter/material.dart';

class SampleWidget extends StatelessWidget {
  const SampleWidget({super.key});

  @override
  Widget build(BuildContext context) {
    return AppScaffold(
      body: AppPadding.medium(
        child: Column(
          children: [
            AppButton(
              child: Text('Hello'),
              onPressed: () {
                // do something
              },
            ),
            ResponsiveBuilder(
              builder: (context, constraints) => Icon(Icons.star),
            ),
            Text('Nested widget'),
          ],
        ),
      ),
    );
  }
}
